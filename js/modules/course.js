/* CourseKit business module: materials to course slides and quizzes.
   Flow: paste notes/handout/web text → Gemini BYOK generates outline + slide deck +
   section quiz → preview (Markdown / printable HTML) → export Markdown or print to PDF.
   v1 exports Markdown and a printable HTML deck; it does NOT produce .pptx.
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }.
   Manual course and AI limits are soft (localStorage, resettable by clearing storage). */
import { makeLimit } from './limit.js';

export const MODULE = {
  id: 'course',
  title: 'Course',
  order: 70,
  async init(ctx) {
    const api = makeCourse(ctx.config, ctx);
    ctx.course = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeCourse(config, ctx) {
  const cfg = config || {};
  const manualLimit = makeLimit({ prefix: cfg.limitPrefix || 'coursekit_manual_', max: cfg.manualMax || 2 });
  const aiLimit = (ctx && ctx.limit) || makeLimit({ prefix: 'coursekit_ai_', max: 20 });

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function nowIso() { return new Date().toISOString(); }

  async function list() {
    const rows = await ctx.db.getAll('courses');
    return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  async function add(rec) {
    rec = Object.assign({ source: 'manual', createdAt: nowIso(), updatedAt: nowIso() }, rec);
    const id = await ctx.db.add('courses', rec);
    return { ok: true, id };
  }

  async function remove(id) { return ctx.db.remove('courses', id); }

  function countChapters(outline) {
    return String(outline || '').split(/\n/).filter((l) => /^#{1,3}\s/.test(l)).length;
  }

  /* Generate a course. Returns { ok, data: {outline, slides, quiz, chapters, questions} } or { ok:false, error }. */
  async function generateCourse(input, opts) {
    opts = opts || {};
    if (!ctx.pro.isPro() && !manualLimit.canUse()) {
      return { ok: false, error: 'Course limit reached for this month (up to ' + manualLimit.max + '). Pro removes the limit.' };
    }
    if (!ctx.pro.isPro() && !aiLimit.canUse()) {
      return { ok: false, error: 'AI generation limit reached for this month (up to ' + aiLimit.max + '). Pro removes the limit.' };
    }
    const text = String(input.text || '').trim();
    if (!text) return { ok: false, error: 'Paste some material first.' };
    if (opts.mock) {
      const d = (cfg.ai && cfg.ai.mock) || {};
      manualLimit.recordUsage(); aiLimit.recordUsage();
      return { ok: true, data: Object.assign({}, d, { chapters: countChapters(d.outline), questions: (d.quiz || []).length }), mock: true };
    }
    const key = (ctx.settings && ctx.settings.getKey()) || '';
    const r = await ctx.gemini.extract(text, { apiKey: key, provider: 'gemini' });
    if (!r.ok) return r;
    const d = r.data || {};
    if (!d.outline || !d.slides || !Array.isArray(d.quiz) || !d.quiz.length) {
      return { ok: false, error: 'Generation did not return a full course (outline, slides, quiz). Try again.' };
    }
    manualLimit.recordUsage(); aiLimit.recordUsage();
    return { ok: true, data: Object.assign({}, d, { chapters: countChapters(d.outline), questions: d.quiz.length }) };
  }

  function mdToHtml(md) {
    const lines = String(md || '').split(/\n/);
    let html = '';
    for (const raw of lines) {
      const l = raw.trim();
      if (!l) { html += ''; continue; }
      if (/^###\s/.test(l)) html += '<h4>' + esc(l.replace(/^###\s/, '')) + '</h4>';
      else if (/^##\s/.test(l)) html += '<h3>' + esc(l.replace(/^##\s/, '')) + '</h3>';
      else if (/^#\s/.test(l)) html += '<h2>' + esc(l.replace(/^#\s/, '')) + '</h2>';
      else if (/^[-*]\s/.test(l)) html += '<li>' + esc(l.replace(/^[-*]\s/, '')) + '</li>';
      else html += '<p>' + esc(l) + '</p>';
    }
    return html;
  }

  function markdownDoc(title, subject, outline, slides, quiz) {
    const parts = ['# ' + (title || 'Course'), '**Subject:** ' + (subject || 'General')];
    parts.push('', '## Outline', outline);
    parts.push('', '## Slides', slides);
    parts.push('', '## Quiz');
    (quiz || []).forEach((q, i) => {
      parts.push('', '**Q' + (i + 1) + '.** ' + q.q, ...(q.options || []).map((o) => '- ' + o), '**Answer:** ' + q.answer, '**Explanation:** ' + q.explain);
    });
    return parts.join('\n');
  }

  function htmlDeck(title, subject, outline, slides, quiz) {
    const slideHtml = mdToHtml(slides).replace(/<h3>/g, '<div class="slide"><h3>').replace(/<li>/g, '<li>').replace(/<h4>/g, '<h4>');
    const slidesArr = String(slides || '').split(/\n/).filter((l) => /^##\s/.test(l));
    const cards = slidesArr.map((s) => {
      const t = s.replace(/^##\s/, '');
      const body = [];
      let inside = false;
      String(slides || '').split(/\n/).forEach((l) => {
        const ls = l.trim();
        if (/^##\s/.test(ls)) { if (inside) { } inside = ls === s; return; }
        if (inside && /^[-*]\s/.test(ls)) body.push('<li>' + esc(ls.replace(/^[-*]\s/, '')) + '</li>');
      });
      return '<section class="slide"><h2>' + esc(t) + '</h2><ul>' + body.join('') + '</ul></section>';
    });
    const quizHtml = (quiz || []).map((q, i) =>
      '<div class="q"><p><strong>Q' + (i + 1) + '.</strong> ' + esc(q.q) + '</p><ul>' +
      (q.options || []).map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul>' +
      '<p class="a">Answer: ' + esc(q.answer) + ' — ' + esc(q.explain) + '</p></div>'
    ).join('');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>' + esc(title || 'Course') + '</title>' +
      '<style>body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;margin:0;color:#1f2937}' +
      '.title{padding:40px 8%;background:#0891b2;color:#fff}' +
      '.slide{page-break-after:always;padding:32px 8%;border-bottom:1px solid #e5e7eb}' +
      '.slide h2{margin-top:0;color:#0891b2}' +
      '.q{padding:12px 8%;border-bottom:1px solid #e5e7eb}.q .a{color:#16a34a}' +
      'ul{padding-left:22px}@media print{.slide{page-break-after:always;border:none}}</style></head><body>' +
      '<div class="title"><h1>' + esc(title || 'Course') + '</h1><p>' + esc(subject || 'General') + '</p></div>' +
      '<div class="outline"><h2>Outline</h2>' + mdToHtml(outline) + '</div>' +
      cards.join('') +
      '<h2 style="padding:12px 8%">Quiz</h2>' + quizHtml +
      '</body></html>';
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function render(el) {
    el.innerHTML =
      '<div class="panel narrow">' +
        '<h2>Course generator</h2>' +
        '<div class="row between"><p class="muted small" data-x="limits"></p>' +
        '<button class="ghost" data-x="upgrade">Upgrade to Pro ($24)</button></div>' +
      '</div>' +
      '<div class="panel narrow add-form">' +
        '<h3>Materials in, course out</h3>' +
        '<div class="grid2">' +
          '<label><span>Course title</span><input data-x="title" placeholder="Intro to X" /></label>' +
          '<label><span>Subject</span><input data-x="subject" placeholder="Marketing" /></label>' +
        '</div>' +
        '<label><span>Material (paste notes, a handout, or a web page)</span><textarea data-x="text" rows="8" placeholder="Paste your material here. It stays on your device."></textarea></label>' +
        '<div class="row"><button class="primary" data-x="gen">Generate course</button>' +
        '<label class="inline"><input data-x="mock" type="checkbox" /> Mock (offline test)</label></div>' +
        '<p class="muted small" data-x="status"></p>' +
      '</div>' +
      '<div class="panel narrow" data-x="outBox" hidden>' +
        '<div class="row between"><h3 data-x="outTitle">Generated course</h3>' +
        '<div><button class="ghost" data-x="md">Export Markdown</button>' +
        '<button class="ghost" data-x="html">Printable HTML (print to PDF)</button></div></div>' +
        '<h3>Outline</h3><div data-x="outline"></div>' +
        '<h3>Slides</h3><div data-x="slides"></div>' +
        '<h3>Quiz</h3><div data-x="quiz"></div>' +
      '</div>' +
      '<div class="panel narrow"><h3>Courses</h3>' +
        '<div class="row"><button class="ghost" data-x="exportAll">Export all as Markdown</button></div>' +
        '<div data-x="list"></div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const upgradeBtn = el.querySelector('[data-x="upgrade"]');
    if (upgradeBtn) upgradeBtn.addEventListener('click', () => ctx.pro && ctx.pro.openCheckout());
    let lastCourse = null;
    const renderLimits = () => {
      q('limits').textContent = 'Free limits this month — courses: ' + manualLimit.remaining() + '/' + manualLimit.max + ' · AI: ' + aiLimit.remaining() + '/' + aiLimit.max + '.';
    };
    const renderList = async () => {
      const rows = await list();
      const box = q('list');
      if (!rows.length) { box.innerHTML = '<p class="empty">No courses yet. Generate one above.</p>'; return; }
      box.innerHTML = '<div class="table-wrap"><table class="mini"><thead><tr>' +
        '<th>Title</th><th>Subject</th><th>Ch</th><th>Q</th><th></th></tr></thead><tbody>' +
        rows.map((r) => '<tr><td>' + esc(r.title) + '</td><td>' + esc(r.subject) + '</td><td>' + esc(r.chapters) + '</td><td>' + esc(r.questions) + '</td>' +
          '<td><button class="btn-inline danger" data-del="' + r.id + '">Delete</button></td></tr>').join('') +
        '</tbody></table></div>';
      box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('Delete this course?')) return;
        await remove(Number(b.dataset.del)); renderList();
      }));
    };
    const renderOut = (c) => {
      q('outBox').hidden = false;
      q('outTitle').textContent = c.title + ' — ' + c.subject;
      q('outline').innerHTML = mdToHtml(c.outline);
      q('slides').innerHTML = mdToHtml(c.slides);
      q('quiz').innerHTML = (c.quiz || []).map((x, i) =>
        '<div style="margin:8px 0;padding:8px;border:1px solid var(--line);border-radius:8px">' +
        '<p><strong>Q' + (i + 1) + '.</strong> ' + esc(x.q) + '</p>' +
        '<ul>' + (x.options || []).map((o) => '<li>' + esc(o) + '</li>').join('') + '</ul>' +
        '<p class="muted small">Answer: ' + esc(x.answer) + ' — ' + esc(x.explain) + '</p></div>').join('');
    };

    q('gen').addEventListener('click', async () => {
      const title = q('title').value.trim() || 'Untitled course';
      const subject = q('subject').value.trim() || 'General';
      const text = q('text').value.trim();
      if (!text) { q('status').textContent = 'Paste some material first.'; return; }
      const mock = q('mock').checked;
      q('status').textContent = mock ? 'Generating (mock)...' : 'Generating…';
      const r = await generateCourse({ title, subject, text }, { mock });
      if (!r.ok) { q('status').textContent = r.error; return; }
      const c = { title, subject, outline: r.data.outline, slides: r.data.slides, quiz: r.data.quiz, chapters: r.data.chapters, questions: r.data.questions, format: 'outline+slides+quiz' };
      await add(c);
      lastCourse = c;
      q('status').textContent = 'Course generated (' + c.chapters + ' chapters, ' + c.questions + ' quiz questions).';
      renderOut(c); renderLimits(); renderList();
    });
    q('md').addEventListener('click', () => {
      if (!lastCourse) return;
      download((lastCourse.title || 'course').replace(/[^\w-]+/g, '-').toLowerCase() + '.md', markdownDoc(lastCourse.title, lastCourse.subject, lastCourse.outline, lastCourse.slides, lastCourse.quiz), 'text/markdown');
      q('status').textContent = 'Markdown exported.';
    });
    q('html').addEventListener('click', () => {
      if (!lastCourse) return;
      const w = window.open('', '_blank');
      if (!w) { q('status').textContent = 'Pop-up blocked. Allow pop-ups to open the printable deck.'; return; }
      w.document.write(htmlDeck(lastCourse.title, lastCourse.subject, lastCourse.outline, lastCourse.slides, lastCourse.quiz));
      w.document.close();
      q('status').textContent = 'Printable deck opened — press Ctrl/Cmd+P to print to PDF.';
    });
    q('exportAll').addEventListener('click', async () => {
      const rows = await list();
      if (!rows.length) { q('status').textContent = 'No courses to export.'; return; }
      download('coursekit-courses.md', rows.map((r) => markdownDoc(r.title, r.subject, r.outline, r.slides, r.quiz)).join('\n\n---\n\n'), 'text/markdown');
      q('status').textContent = 'Exported ' + rows.length + ' courses.';
    });
    renderLimits(); renderList();
  }

  return { list, add, remove, generateCourse, markdownDoc, htmlDeck, render };
}
