// 查重疊：在瀏覽器開簡報，按 F12 打開開發者工具的 Console，貼上這整段按 Enter。
// 它會一頁一頁按到最後一段（每一頁的動畫都放完），找出這幾種地方，最後印出清單：
//   字疊字、字跑出它的框、字壓到別的框、框疊框或框貼在一起（連框的影子一起算）、字被切到畫面外，
//   還有範本留下的字（電鍋主管那一份的內容沒換掉）
// 清單是空的才算過。有列出來的，打開那一頁用眼睛看一次再改。
(async () => {
  const 影子 = cs => {   // 框的影子往外多佔幾格
    const m = (cs.boxShadow || '').match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px/);
    return m ? [parseFloat(m[1]) * Reveal.getScale(), parseFloat(m[2]) * Reveal.getScale()] : [0, 0];   // 影子也跟著簡報縮放
  };
  const 淡 = e => { let o = 1; for (let p = e; p && p.nodeType === 1; p = p.parentElement) o *= parseFloat(getComputedStyle(p).opacity); return o < 0.3; };   // 很淡的浮水印不算
  // 跟底色幾乎一樣的圖也不算（例如黑底上的深灰裝飾線，畫面上看不見）
  const 色 = c => { const m = (c || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(parseFloat); return v.length > 3 && v[3] === 0 ? null : v.slice(0, 3); };
  const 亮 = v => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2]); };
  const 底色 = e => { for (let p = e.parentElement; p; p = p.parentElement) { const v = 色(getComputedStyle(p).backgroundColor); if (v) return v; } return 色(getComputedStyle(document.querySelector('.reveal') || document.body).backgroundColor) || [255, 255, 255]; };
  const 看不見的圖 = e => {
    if (e.tagName !== 'svg') return false;
    const 底 = 亮(底色(e)); let 最大 = 1;
    [e, ...e.querySelectorAll('path,line,rect,circle,ellipse,polyline,polygon,text')].slice(0, 40).forEach(x => {
      const cs = getComputedStyle(x);
      for (const c of [cs.stroke, cs.fill]) { const v = 色(c); if (!v) continue; const L = 亮(v); 最大 = Math.max(最大, (Math.max(L, 底) + 0.05) / (Math.min(L, 底) + 0.05)); }
    });
    return 最大 < 2;   // 對比不到 2，投影幕上幾乎看不見
  };
  const 結果 = [];
  const 頁數 = Reveal.getTotalSlides();
  const 畫面 = document.querySelector('.reveal .slides').getBoundingClientRect();
  const 尺 = Reveal.getScale() * Reveal.getConfig().width / 1280;   // 視窗大小不同時，距離的標準跟著簡報縮放（1280 寬的視窗剛好是 1）
  // 量的時候先把動畫關掉，直接量放完的樣子。不然分頁在背景、或用無頭瀏覽器跑，動畫會放得很慢，量到還沒出場的東西就漏抓
  const 關動畫 = document.createElement('style');
  關動畫.textContent = '*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important;animation-duration:0s!important;animation-delay:0s!important}';
  document.head.appendChild(關動畫);
  const 原本變形 = Reveal.getConfig().autoAnimate;
  Reveal.configure({ autoAnimate: false });   // 格子變形也先關掉，直接量變形完的樣子
  const 等 = ms => new Promise(r => setTimeout(r, ms));
  // 範本留下的字：四種風格與範例都是電鍋主管那一份，這些是那一份自己的內容，你的簡報裡不該出現。
  // 頁面的大標（例如「主管的下一步」「改過的四格分鏡」）可以留，不在這張表裡。
  const 範本的字 = [
    '我選了電鍋：三輪整理', '家家都有、天天煮晚餐', '她最在意的是快、不想等',
    '我煮飯常常忘記外鍋要放幾杯水',
    '飯好了傳訊息給我有什麼用', '我還要用同一個鍋蒸水餃', '等水餃好了飯都冷了', '飯熟了，不等於可以吃了',
    '傍晚六點，她在紙上寫了一個', '我替電鍋裡的 AI 說', '飯和魚我顧', '七點整一起好', '青菜六點五十下鍋',
    '你怎麼知道你爸七點到', '我以為她要快', '大家一起吃熱的', '她做飯的節奏', '被家人進門的時間牽著走',
    '電鍋裡的菜什麼時候好', '爸爸什麼時候進門', '她不用一直回頭看',
    '我會從一個人畫的一天裡最用力的一個字，問出她真正在意的事', '指著「趕」連問三次為什麼', '煮白飯我自己會',
    '我會照一個人說的話，決定 AI 該對準什麼、不該教什麼', '我能把一個還沒做出來的 AI，先做成別人讀得懂的樣子',
    '設計開發報告第三段那一天', '主管報告第三段「有了 AI 之後的一天」',
    '從爸爸手機算出七點到', '先問爸爸，再自己算', 'AI 從爸爸手機的位置', '他每天真的幾點進門',
    '每次說七點到，常常七點半才進門', '在第 2 格打了問號', '下一輪，先去見爸爸',
  ];
  const 去標點 = s => s.replace(/[\s「」『』，。、；：？！?!,.:;（）()…—\-]/g, '');
  const 路徑 = decodeURIComponent(location.pathname);
  const 查範本字 = !路徑.includes('/風格/') && !路徑.includes('電鍋主管簡報');   // 打開的是四種風格或範例本身，就不查這一項
  for (let i = 0; i < 頁數; i++) {
    Reveal.slide(i, 0, 100);
    await 等(600);
    await Promise.race([Promise.all(document.getAnimations().filter(a => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))), 等(3000)]);   // 用程式放的動畫也等它放完
    document.body.offsetHeight;
    const 頁 = Reveal.getCurrentSlide();
    const 字們 = [], 框們 = [];
    頁.querySelectorAll('*').forEach(e => {
      if (e.closest('aside.notes')) return;
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.05) return;
      const r = e.getBoundingClientRect();
      if (r.width < 4 * 尺 || r.height < 4 * 尺) return;
      const 有字 = [...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
      const 四邊 = ['Top', 'Right', 'Bottom', 'Left'].every(k => cs['border' + k + 'Style'] !== 'none' && parseFloat(cs['border' + k + 'Width']) > 0);
      const 有框 = 四邊 || cs.backgroundColor !== 'rgba(0, 0, 0, 0)';   // 只有一條上框線的是分隔線，不算框
      const 名 = (e.textContent || e.tagName).trim().replace(/\s+/g, '').slice(0, 12) || e.tagName;
      if (有字) {
        const rg = document.createRange(); rg.selectNodeContents(e); let tr = rg.getBoundingClientRect(); if (!tr.width) tr = r;
        // 只量字本身的高度，不算行距留的空白（上下兩行貼得近不算疊）
        const 字高 = parseFloat(cs.fontSize) * Reveal.getScale(), 行高 = cs.lineHeight === 'normal' ? 字高 * 1.2 : parseFloat(cs.lineHeight) * Reveal.getScale();
        const 縮 = Math.max(0, (行高 - 字高) / 2);
        字們.push({ e, r: { left: tr.left, right: tr.right, top: tr.top + 縮, bottom: tr.bottom - 縮 }, 名 });
      }
      if (r.width > 1000 * 尺 && r.height > 500 * 尺) return;   // 整頁的底色不算
      if (((有框 && (e.textContent || '').trim()) || e.tagName === 'svg' || e.tagName === 'IMG') && !淡(e) && !看不見的圖(e)) {   // 沒有字的色塊、圓圈是裝飾，不算
        const [dx, dy] = 影子(cs);
        const 含影子 = { left: r.left + Math.min(0, dx), right: r.right + Math.max(0, dx), top: r.top + Math.min(0, dy), bottom: r.bottom + Math.max(0, dy) };
        框們.push({ e, r, 含影子, 名 });
      }
    });
    const 疊 = (a, b, 至少) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 至少 * 尺 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 至少 * 尺;
    const 包住 = (外, 內) => 內.left >= 外.left - 4 * 尺 && 內.right <= 外.right + 4 * 尺 && 內.top >= 外.top - 4 * 尺 && 內.bottom <= 外.bottom + 4 * 尺;
    const 問題 = [];
    for (let a = 0; a < 字們.length; a++) for (let b = a + 1; b < 字們.length; b++) {
      const A = 字們[a], B = 字們[b];
      if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
      if (疊(A.r, B.r, 3)) 問題.push(`字疊字：「${A.名}」和「${B.名}」`);
    }
    for (const 字 of 字們) {
      if (字.r.bottom > 畫面.bottom + 2 * 尺 || 字.r.right > 畫面.right + 2 * 尺 || 字.r.top < 畫面.top - 2 * 尺) 問題.push(`字被切到畫面外：「${字.名}」`);
      for (const 框 of 框們) {
        if (框.e === 字.e) continue;
        if (框.e.contains(字.e)) { if (!包住(框.r, 字.r)) 問題.push(`字跑出框：「${字.名}」`); continue; }
        if (字.e.contains(框.e)) continue;
        if (框.e.tagName === 'svg' && 框.e.parentElement && 框.e.parentElement.contains(字.e)) continue;   // 同一個框裡的小圖示
        if (疊(字.r, 框.r, 3)) 問題.push(`字壓到別的框：「${字.名}」壓到「${框.名}」`);
      }
    }
    for (let a = 0; a < 框們.length; a++) for (let b = a + 1; b < 框們.length; b++) {
      const A = 框們[a], B = 框們[b];
      if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
      if (疊(A.r, B.r, 3)) 問題.push(`框疊框：「${A.名}」和「${B.名}」`);
      else if (疊(A.含影子, B.含影子, -4)) 問題.push(`框貼在一起（連影子不到 4 點）：「${A.名}」和「${B.名}」`);
    }
    if (查範本字) {
      const 這頁的字 = 去標點([...頁.querySelectorAll('*')].filter(e => !e.closest('aside.notes')).map(e => [...e.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join('')).join(''));
      for (const 句 of 範本的字) if (這頁的字.includes(去標點(句))) 問題.push(`範本留下的字：「${句}」`);
    }
    結果.push({ 頁: i + 1, 問題: [...new Set(問題)] });
  }
  關動畫.remove();
  Reveal.configure({ autoAnimate: 原本變形 });
  Reveal.slide(0, 0, -1);
  console.table(結果.map(x => ({ 頁: x.頁, 幾處: x.問題.length, 問題: x.問題.join('；') })));
  window.查重疊結果 = 結果;
  return JSON.stringify(結果.map(x => [x.頁, x.問題]));
})();
