// script.js — UI behavior + CSV export + combined and subject-wise attendance + charts + tooltips
document.addEventListener('DOMContentLoaded', function () {
  // ---------- Basic UI ----------
  document.getElementById('year').textContent = new Date().getFullYear();

  // Mobile nav toggle
  const mobileToggle = document.getElementById('mobile-toggle');
  const mainNav = document.getElementById('main-nav');
  if (mobileToggle && mainNav) {
    mobileToggle.addEventListener('click', () => {
      mainNav.classList.toggle('open');
      mobileToggle.setAttribute('aria-expanded', mainNav.classList.contains('open'));
    });
  }

  // Avatar initials
  const nameEl = document.querySelector('.profile-name');
  const avatarEl = document.getElementById('avatar');
  if (nameEl && avatarEl) {
    const name = nameEl.textContent.trim();
    const initials = name.split(' ').map(n => n[0] || '').slice(0,2).join('').toUpperCase();
    avatarEl.textContent = initials || avatarEl.textContent;
  }

  // ---------- Helpers ----------
  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
  function wrapText(ctx, text, x, y, maxWidth) {
    const words = String(text).split(' ');
    let line = '';
    const lines = [];
    for (let n = 0; n < words.length; n++) {
      const testLine = line ? line + ' ' + words[n] : words[n];
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        lines.push(line);
        line = words[n];
      } else {
        line = testLine;
      }
    }
    lines.push(line);
    const lineHeight = 14;
    const startY = y - ((lines.length - 1) * lineHeight) / 2;
    ctx.textAlign = 'center';
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x, startY + i * lineHeight);
    }
  }
  function genColors(n, saturation = 65, light = 55) {
    const colors = [];
    for (let i = 0; i < n; i++) {
      const hue = Math.round((i * (360 / n)) % 360);
      colors.push(`hsl(${hue} ${saturation}% ${light}%)`);
    }
    return colors;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  }

  // ---------- Table & Aggregation ----------
  const table = document.getElementById('attendance-table');
  const todayStatusEl = document.getElementById('today-status');

  function computeAggregatesAndRender() {
    if (!table) return;
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    let totalLectures = 0;
    let totalPresent = 0;
    let totalAbsent = 0;
    const subjects = {}; // aggregation

    rows.forEach(tr => {
      const lectures = parseInt(tr.dataset.lectures || '1', 10) || 1;
      const subject = (tr.dataset.subject || (tr.cells[1] && tr.cells[1].textContent.trim()) || 'Unknown');
      const statusCell = tr.querySelector('td.status');
      const statusText = statusCell ? statusCell.textContent.trim().toLowerCase() : '';
      const isPresent = statusText === 'present' || statusText === 'p';
      const isAbsent = statusText === 'absent' || statusText === 'a';

      totalLectures += lectures;
      if (isPresent) totalPresent += lectures;
      else if (isAbsent) totalAbsent += lectures;
      else totalAbsent += lectures;

      if (!subjects[subject]) subjects[subject] = { lectures: 0, present: 0, absent: 0 };
      subjects[subject].lectures += lectures;
      if (isPresent) subjects[subject].present += lectures;
      else subjects[subject].absent += lectures;
    });

    // render combined summary
    document.getElementById('total-lectures').textContent = totalLectures;
    document.getElementById('total-present').textContent = totalPresent;
    document.getElementById('total-absent').textContent = totalAbsent;
    const overallPct = totalLectures > 0 ? Math.round((totalPresent / totalLectures) * 100) : 0;
    document.getElementById('overall-attendance').textContent = overallPct + '%';

    // render today's status (first row considered latest)
    const firstRow = rows[0];
    if (firstRow) {
      const firstStatus = firstRow.querySelector('td.status');
      const firstInTime = firstRow.querySelector('td:nth-child(3)');
      if (firstStatus) {
        todayStatusEl.textContent = firstStatus.textContent + (firstInTime && firstInTime.textContent !== '-' ? ' • ' + firstInTime.textContent : '');
        if (firstStatus.classList.contains('present')) todayStatusEl.style.color = 'var(--primary)';
        if (firstStatus.classList.contains('absent')) todayStatusEl.style.color = '#e11d48';
      } else {
        todayStatusEl.textContent = 'No data';
      }
    }

    // fill subject table
    const subjTbody = document.querySelector('#subject-table tbody');
    subjTbody.innerHTML = '';
    Object.keys(subjects).sort().forEach(subName => {
      const s = subjects[subName];
      const pct = s.lectures > 0 ? Math.round((s.present / s.lectures) * 100) : 0;
      const tr = document.createElement('tr');

      const tdName = document.createElement('td'); tdName.textContent = subName; tr.appendChild(tdName);
      const tdLect = document.createElement('td'); tdLect.textContent = s.lectures; tr.appendChild(tdLect);
      const tdPres = document.createElement('td'); tdPres.textContent = s.present; tr.appendChild(tdPres);
      const tdAbs = document.createElement('td'); tdAbs.textContent = s.absent; tr.appendChild(tdAbs);

      const tdPct = document.createElement('td');
      const progressWrap = document.createElement('span'); progressWrap.className = 'subj-progress';
      const progressBar = document.createElement('i'); progressBar.style.width = pct + '%';
      progressWrap.appendChild(progressBar);
      const chip = document.createElement('span'); chip.className = 'percent-chip'; chip.textContent = pct + '%';
      tdPct.appendChild(progressWrap); tdPct.appendChild(chip); tr.appendChild(tdPct);

      subjTbody.appendChild(tr);
    });
  }

  computeAggregatesAndRender();

  // ---------- CSV Download ----------
  const csvBtn = document.getElementById('download-csv');
  if (csvBtn && table) {
    csvBtn.addEventListener('click', () => {
      const csv = tableToCSV(table);
      downloadCSV(csv, 'attendance.csv');
    });
  }
  function tableToCSV(tableEl) {
    const rows = Array.from(tableEl.querySelectorAll('tr'));
    const csvRows = rows.map(row => {
      const cols = Array.from(row.querySelectorAll('th, td'));
      return cols.map(td => {
        let txt = td.textContent.trim().replace(/\n/g, ' ');
        if (txt.includes(',') || txt.includes('"')) txt = '"' + txt.replace(/"/g, '""') + '"';
        return txt;
      }).join(',');
    });
    return csvRows.join('\n');
  }
  function downloadCSV(csvString, filename) {
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url); link.setAttribute('download', filename);
    link.style.display = 'none'; document.body.appendChild(link); link.click();
    document.body.removeChild(link); URL.revokeObjectURL(url);
  }

  // ---------- Charts (bar, donut, trend) & interactivity ----------
  // read subject data
  function readSubjectDataForCharts() {
    const rows = Array.from(document.querySelectorAll('#subject-table tbody tr'));
    return rows.map(tr => {
      const cols = tr.querySelectorAll('td');
      const name = cols[0].textContent.trim();
      const lectures = parseInt(cols[1].textContent.trim(), 10) || 0;
      const present = parseInt(cols[2].textContent.trim(), 10) || 0;
      const absent = parseInt(cols[3].textContent.trim(), 10) || 0;
      const pct = Math.round((present / Math.max(1, lectures)) * 100) || 0;
      return { name, lectures, present, absent, pct };
    });
  }

  // bar chart (returns meta for hit testing)
  function drawBarChartWithMeta(canvas, data) {
    if (!canvas || !data || data.length === 0) return null;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0,0,width,height);

    const padding = { top: 28, right: 18, bottom: 48, left: 48 };
    const plotW = width - padding.left - padding.right;
    const plotH = height - padding.top - padding.bottom;
    const barGap = 14;
    const n = data.length;
    const barW = Math.max(12, (plotW - barGap * (n - 1)) / n);
    const maxV = 100;

    ctx.font = '12px system-ui, Arial';
    ctx.fillStyle = '#223';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#eef4fb';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 5; g++) {
      const val = (g * 20);
      const y = padding.top + plotH - (val / maxV) * plotH;
      ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(padding.left + plotW, y); ctx.stroke();
      ctx.fillStyle = '#7b8794'; ctx.fillText(String(val) + '%', 6, y);
    }

    const colors = genColors(n, 65, 48);
    const items = [];
    data.forEach((d, i) => {
      const x = padding.left + i * (barW + barGap);
      const h = (d.pct / maxV) * plotH;
      const y = padding.top + plotH - h;
      roundRect(ctx, x, y, barW, h, 6);
      ctx.fillStyle = colors[i]; ctx.fill();

      ctx.fillStyle = '#061022'; ctx.font = '600 12px system-ui, Arial'; ctx.textAlign = 'center';
      ctx.fillText(d.pct + '%', x + barW / 2, y - 10);

      ctx.fillStyle = '#3a4750'; ctx.font = '12px system-ui, Arial';
      wrapText(ctx, d.name, x + barW / 2, padding.top + plotH + 14, barW + 8);

      items.push({ x, y, w: barW, h, data: d });
    });

    return { items, padding, plotW, plotH, barW, barGap };
  }

  // donut chart: returns arcs metadata for hit-testing
  function drawDonut(canvas, data) {
    if (!canvas || !data || data.length === 0) {
      if (canvas && canvas.getContext) {
        const ctx = canvas.getContext('2d'); ctx.clearRect(0,0,canvas.width,canvas.height);
      }
      return null;
    }
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0,0,width,height);

    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.34;
    const inner = radius * 0.52;
    const totalLectures = data.reduce((s, d) => s + (d.lectures || 0), 0) || 1;
    const colors = genColors(data.length, 70, 55);

    let start = -Math.PI / 2;
    const arcs = [];
    data.forEach((d, i) => {
      const slice = (d.lectures || 0) / totalLectures;
      const end = start + slice * Math.PI * 2;

      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, radius, start, end); ctx.closePath();
      ctx.fillStyle = colors[i]; ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();

      arcs.push({ start, end, data: d, color: colors[i], mid: (start + end)/2 });
      start = end;
    });

    // mask center to create donut
    ctx.beginPath(); ctx.fillStyle = getComputedStyle(document.body).backgroundColor || '#fff';
    ctx.moveTo(cx, cy); ctx.arc(cx, cy, inner, 0, Math.PI * 2); ctx.fill();

    // center label
    ctx.fillStyle = '#0b6cf0'; ctx.font = '600 13px system-ui, Arial'; ctx.textAlign = 'center';
    ctx.fillText('Lecture distribution', cx, cy + radius + 30);

    return { arcs, cx, cy, radius, inner };
  }

  // trend chart
  function buildTrendDataFromAttendanceTable() {
    const rows = Array.from(document.querySelectorAll('#attendance-table tbody tr'));
    const byDate = {};
    rows.forEach(tr => {
      const dateCell = tr.cells[0] && tr.cells[0].textContent.trim();
      const lectures = parseInt(tr.dataset.lectures || '1', 10) || 1;
      const statusCell = tr.querySelector('td.status');
      const status = statusCell ? statusCell.textContent.trim().toLowerCase() : '';
      if (!dateCell) return;
      if (!byDate[dateCell]) byDate[dateCell] = { lectures: 0, present: 0 };
      byDate[dateCell].lectures += lectures;
      if (status === 'present' || status === 'p') byDate[dateCell].present += lectures;
    });
    const arr = Object.keys(byDate).sort().map(d => {
      const val = byDate[d];
      const pct = Math.round((val.present / Math.max(1, val.lectures)) * 100);
      return { date: d, lectures: val.lectures, present: val.present, pct };
    });
    return arr;
  }
  function drawTrend(canvas, trendData) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0,0,width,height);

    if (!trendData || trendData.length === 0) {
      ctx.fillStyle = '#6b7280'; ctx.font = '14px system-ui, Arial';
      ctx.textAlign = 'center'; ctx.fillText('No trend data available', width/2, height/2);
      return null;
    }

    const padding = { top: 28, right: 28, bottom: 48, left: 54 };
    const plotW = width - padding.left - padding.right;
    const plotH = height - padding.top - padding.bottom;
    const maxLect = Math.max(...trendData.map(d => d.lectures), 1);
    const maxPct = 100;
    const n = trendData.length;
    const gap = 12;
    const barW = Math.max(8, (plotW - gap*(n-1)) / n);

    ctx.strokeStyle = '#eef4fb'; ctx.lineWidth = 1; ctx.font = '12px system-ui, Arial'; ctx.fillStyle = '#7b8794';
    for (let i = 0; i <= 4; i++) {
      const val = i * 25;
      const y = padding.top + plotH - (val / maxPct) * plotH;
      ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(padding.left + plotW, y); ctx.stroke();
      ctx.fillText(val + '%', 8, y);
    }

    const itemsMeta = [];
    const barColor = 'hsl(220 70% 58%)';
    trendData.forEach((d, i) => {
      const x = padding.left + i * (barW + gap);
      const lectRatio = d.lectures / Math.max(maxLect, 1);
      const barHeight = lectRatio * plotH * 0.9;
      const y = padding.top + plotH - barHeight;
      roundRect(ctx, x, y, barW, barHeight, 6);
      ctx.fillStyle = '#e6f2ff'; ctx.fill();
      ctx.beginPath();
      const innerH = Math.max(2, barHeight * 0.92);
      ctx.fillStyle = barColor; roundRect(ctx, x + 1.5, y + (barHeight - innerH) + 1.5, barW - 3, innerH - 3, 4); ctx.fill();
      itemsMeta.push({ x, y, w: barW, h: barHeight, data: d });
      ctx.fillStyle = '#3a4750'; ctx.font = '12px system-ui, Arial'; wrapText(ctx, d.date, x + barW/2, padding.top + plotH + 14, barW + 8);
    });

    const points = trendData.map((d, i) => {
      const x = padding.left + i * (barW + gap) + barW / 2;
      const y = padding.top + plotH - (d.pct / maxPct) * plotH;
      return { x, y, pct: d.pct, date: d.date, lectures: d.lectures, present: d.present };
    });

    ctx.lineWidth = 2.5; ctx.strokeStyle = '#0b6cf0'; ctx.beginPath();
    points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();

    points.forEach(p => {
      ctx.beginPath(); ctx.fillStyle = '#fff'; ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#0b6cf0'; ctx.stroke();
      ctx.fillStyle = '#061022'; ctx.font = '600 11px system-ui, Arial'; ctx.textAlign = 'center';
      ctx.fillText(p.pct + '%', p.x, p.y - 10);
    });

    return { itemsMeta, points, padding, plotW, plotH };
  }

  // donut hit test
  function donutHitTest(meta, mouseX, mouseY, canvas) {
    if (!meta) return null;
    const rect = canvas.getBoundingClientRect();
    const x = mouseX - rect.left;
    const y = mouseY - rect.top;
    const dx = x - meta.cx;
    const dy = y - meta.cy;
    const dist = Math.sqrt(dx*dx + dy*dy);
    if (dist < meta.inner || dist > meta.radius) return null;
    let angle = Math.atan2(dy, dx);
    // normalize angles to -PI/2..3PI/2 range similar to arcs
    // attempt direct matching
    for (let i = 0; i < meta.arcs.length; i++) {
      const a = meta.arcs[i];
      if (angle >= a.start && angle <= a.end) return { index: i, arc: a };
    }
    // fallback: normalize positive and test
    if (angle < 0) angle += Math.PI*2;
    for (let i = 0; i < meta.arcs.length; i++) {
      const a = meta.arcs[i];
      let s = a.start < 0 ? a.start + Math.PI*2 : a.start;
      let e = a.end < 0 ? a.end + Math.PI*2 : a.end;
      if (angle >= s && angle <= e) return { index: i, arc: a };
    }
    return null;
  }

  // bar hit test
  function barHitTest(meta, mouseX, mouseY, canvas) {
    if (!meta) return null;
    const rect = canvas.getBoundingClientRect();
    const x = mouseX - rect.left;
    const y = mouseY - rect.top;
    for (let i = 0; i < meta.items.length; i++) {
      const it = meta.items[i];
      if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) {
        return { index: i, item: it };
      }
    }
    return null;
  }

  // ---------- Tooltip UI ----------
  const tooltipEl = (() => {
    let el = document.getElementById('chart-tooltip');
    if (!el) { el = document.createElement('div'); el.id = 'chart-tooltip'; document.body.appendChild(el); }
    return el;
  })();
  function showTooltip(html, x, y) {
    tooltipEl.innerHTML = html;
    tooltipEl.style.left = x + 'px';
    tooltipEl.style.top = y + 'px';
    tooltipEl.removeAttribute('hidden');
    tooltipEl.classList.add('show');
  }
  function hideTooltip() {
    tooltipEl.classList.remove('show');
    setTimeout(() => tooltipEl.setAttribute('hidden', ''), 120);
  }

  // ---------- Orchestration: draw all charts and wire interactions ----------
  let barMeta = null, donutMeta = null, trendMeta = null;
  function redrawChartsInteractive() {
    computeAggregatesAndRender(); // ensure subject table up to date
    const subjectData = readSubjectDataForCharts();
    const barCanvas = document.getElementById('barCanvas');
    const donutCanvas = document.getElementById('donutCanvas');
    const trendCanvas = document.getElementById('trendCanvas');
    barMeta = drawBarChartWithMeta(barCanvas, subjectData);
    donutMeta = drawDonut(donutCanvas, subjectData);
    const trendData = buildTrendDataFromAttendanceTable();
    trendMeta = drawTrend(trendCanvas, trendData);
  }

  // interactions: barCanvas
  const barCanvasEl = document.getElementById('barCanvas');
  if (barCanvasEl) {
    barCanvasEl.addEventListener('mousemove', (ev) => {
      if (!barMeta) return;
      const hit = barHitTest(barMeta, ev.clientX, ev.clientY, barCanvasEl);
      if (hit) {
        const d = hit.item.data;
        const html = `<strong>${escapeHtml(d.name)}</strong><br/>Present: ${d.present}<br/>Lectures: ${d.lectures}<br/>${d.pct}%`;
        showTooltip(html, ev.clientX + 12, ev.clientY - 10);
      } else hideTooltip();
    });
    barCanvasEl.addEventListener('mouseout', hideTooltip);
  }

  // donut interactions
  const donutCanvasEl = document.getElementById('donutCanvas');
  if (donutCanvasEl) {
    donutCanvasEl.addEventListener('mousemove', (ev) => {
      if (!donutMeta) return;
      const hit = donutHitTest(donutMeta, ev.clientX, ev.clientY, donutCanvasEl);
      if (hit) {
        const d = hit.arc.data;
        const total = donutMeta.arcs.reduce((s,a)=> s + (a.data.lectures||0), 0) || 1;
        const pct = Math.round((d.lectures / total) * 100);
        const html = `<strong>${escapeHtml(d.name)}</strong><br/>Lectures: ${d.lectures}<br/>${pct}% of total`;
        showTooltip(html, ev.clientX + 12, ev.clientY - 10);
      } else hideTooltip();
    });
    donutCanvasEl.addEventListener('mouseout', hideTooltip);
  }

  // trend interactions
  const trendCanvasEl = document.getElementById('trendCanvas');
  if (trendCanvasEl) {
    trendCanvasEl.addEventListener('mousemove', (ev) => {
      if (!trendMeta) return;
      const rect = trendCanvasEl.getBoundingClientRect();
      const mx = ev.clientX - rect.left;
      const my = ev.clientY - rect.top;
      let found = null;
      if (trendMeta.points) {
        for (let p of trendMeta.points) {
          const dx = mx - p.x;
          const dy = my - p.y;
          if (Math.sqrt(dx*dx + dy*dy) <= 8) { found = { type:'point', data: p }; break; }
        }
      }
      if (!found && trendMeta.itemsMeta) {
        for (let it of trendMeta.itemsMeta) {
          if (mx >= it.x && mx <= it.x + it.w && my >= it.y && my <= it.y + it.h) {
            found = { type:'bar', data: it.data }; break;
          }
        }
      }
      if (found) {
        const d = found.data;
        const html = found.type === 'point'
          ? `<strong>${escapeHtml(d.date)}</strong><br/>Attendance: ${d.pct}%<br/>Present: ${d.present}<br/>Lectures: ${d.lectures}`
          : `<strong>${escapeHtml(d.date)}</strong><br/>Lectures: ${d.lectures}<br/>Present: ${d.present}<br/>${d.pct}%`;
        showTooltip(html, ev.clientX + 12, ev.clientY - 12);
      } else hideTooltip();
    });
    trendCanvasEl.addEventListener('mouseout', hideTooltip);
  }

  // redraw on resize (debounced)
  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redrawChartsInteractive, 140);
  });

  // initial draw (small delay to allow subject table population)
  setTimeout(redrawChartsInteractive, 160);
});
