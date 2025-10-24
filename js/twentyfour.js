// 24点 游戏逻辑与UI
(function(){
  const state = {
    mode: 'free', // 'free' | 'comp'
    numbers: [], // 原始数值（1..10）
    display: [], // 显示牌面（A,2..10,J,Q,K）
    exprTokens: [],
    hint: '',
    timer: null,
    timeLeft: 60,
    duration: 60,
    score: 0,
    stats: { attempts: 0, correct: 0 },
    history: []
  };

  const cardsEl = document.getElementById('cards');
  const exprEl = document.getElementById('expr');
  const descEl = document.getElementById('desc');
  const compBox = document.getElementById('comp-box');
  const timerEl = document.getElementById('timer');
  const scoreEl = document.getElementById('score');
  const durationEl = document.getElementById('duration');
  const durationLabelEl = document.getElementById('duration-label');
  const timeProgressEl = document.getElementById('time-progress');
  const toastEl = document.getElementById('toast');
  const statAttemptsEl = document.getElementById('stat-attempts');
  const statCorrectEl = document.getElementById('stat-correct');
  const statAccuracyEl = document.getElementById('stat-accuracy');

  // 导航
  document.getElementById('btn-home').addEventListener('click', () => {
    window.location.href = 'index.html';
  });
  document.getElementById('btn-back').addEventListener('click', () => {
    window.history.back();
  });

  // 模式选择
  document.getElementById('free-mode').addEventListener('click', () => startGame('free'));
  document.getElementById('comp-mode').addEventListener('click', () => startGame('comp'));

  function startGame(mode){
    state.mode = mode;
    document.getElementById('mode-select').classList.add('hidden');
    document.getElementById('game-panel').classList.remove('hidden');
    compBox.classList.toggle('hidden', mode !== 'comp');
    // 初始化统计
    loadStats();
    renderStats();
    // 设置倒计时参数
    if(durationEl){
      state.duration = parseInt(durationEl.value, 10) || 60;
      durationLabelEl.textContent = `${state.duration}s`;
    }
    if(mode === 'comp') startTimer();
    newProblem();
  }

  function startTimer(){
    clearInterval(state.timer);
    state.timeLeft = state.duration;
    timerEl.textContent = `${state.timeLeft}s`;
    state.score = 0;
    scoreEl.textContent = state.score;
    if(timeProgressEl){
      timeProgressEl.style.width = '100%';
    }
    state.timer = setInterval(() => {
      state.timeLeft--;
      timerEl.textContent = `${state.timeLeft}s`;
      if(timeProgressEl){
        const pct = Math.max(0, Math.min(100, Math.round((state.timeLeft/state.duration)*100)));
        timeProgressEl.style.width = pct + '%';
      }
      if(state.timeLeft <= 0){
        clearInterval(state.timer);
        alert(`时间到！得分：${state.score}`);
      }
    }, 1000);
  }

  // 生成可解题目
  function newProblem(){
    // 清空表达式
    state.exprTokens = [];
    renderExpr();

    // 循环直到生成可解
    let solvable = null;
    let nums = null;
    while(!solvable){
      nums = Array.from({length:4}, () => 1 + Math.floor(Math.random()*10));
      solvable = solve24(nums);
    }
    state.numbers = nums;
    state.hint = solvable.expr;
    state.display = nums.map(n => numberToFace(n));
    renderCards();
    descEl.textContent = `请用 ${state.display.join('、')} 组成24（每张牌使用一次，可用括号）`;
  }

  function numberToFace(n){
    if(n === 1) return 'A';
    if(n === 10){
      const faces = ['10','J','Q','K'];
      return faces[Math.floor(Math.random()*faces.length)];
    }
    return String(n);
  }

  // 求解器：递归枚举
  function solve24(nums){
    const EPS = 1e-6;
    function helper(arr){
      const results = [];
      if(arr.length === 1){
        results.push({ value: arr[0].value, expr: arr[0].expr});
        return results;
      }
      for(let i=0;i<arr.length;i++){
        for(let j=0;j<arr.length;j++){
          if(i===j) continue;
          const rest = [];
          for(let k=0;k<arr.length;k++) if(k!==i && k!==j) rest.push(arr[k]);
          const a = arr[i], b = arr[j];
          const candidates = [];
          candidates.push({ value: a.value + b.value, expr: `(${a.expr}+${b.expr})`});
          candidates.push({ value: a.value - b.value, expr: `(${a.expr}-${b.expr})`} );
          candidates.push({ value: b.value - a.value, expr: `(${b.expr}-${a.expr})`} );
          candidates.push({ value: a.value * b.value, expr: `(${a.expr}*${b.expr})`} );
          if(Math.abs(b.value) > EPS) candidates.push({ value: a.value / b.value, expr: `(${a.expr}/${b.expr})`} );
          if(Math.abs(a.value) > EPS) candidates.push({ value: b.value / a.value, expr: `(${b.expr}/${a.expr})`} );
          for(const c of candidates){
            const next = rest.concat([c]);
            const sub = helper(next);
            for(const s of sub){ results.push(s); }
          }
        }
      }
      return results;
    }
    const start = nums.map(n => ({ value: n, expr: String(n) }));
    const all = helper(start);
    for(const r of all){
      if(Math.abs(r.value - 24) < EPS){
        return r;
      }
    }
    return null;
  }

  // 渲染卡牌
  function renderCards(){
    cardsEl.innerHTML = '';
    const suits = [
      { name: 'hearts', char: '♥', color: 'red' },
      { name: 'diamonds', char: '♦', color: 'red' },
      { name: 'spades', char: '♠', color: 'black' },
      { name: 'clubs', char: '♣', color: 'black' }
    ];
    state.numbers.forEach((num, idx) => {
      const face = state.display[idx];
      const suit = suits[Math.floor(Math.random()*suits.length)];
      const card = document.createElement('button');
      card.className = `card ${suit.color}`;
      card.dataset.index = String(idx);
      // 修复扑克牌显示，确保数字正向显示
      card.innerHTML = `
        <span class="corner">${face}<br>${suit.char}</span>
        <span class="corner bottom">${face}<br>${suit.char}</span>
        <span class="center">${face}</span>
      `;
      card.addEventListener('click', () => useCard(idx));
      cardsEl.appendChild(card);
    });
  }

  function useCard(idx){
    // 统计已用牌次数
    const usedCounts = countUsedCards();
    if(usedCounts[idx] >= 1) return; // 每张牌仅一次
    state.exprTokens.push({ type: 'num', value: state.numbers[idx], index: idx });
    renderExpr();
    // 标记卡牌为已使用
    const btn = cardsEl.querySelector(`[data-index='${idx}']`);
    if(btn) btn.classList.add('used');
  }

  // 操作按钮
  document.querySelectorAll('[data-op]').forEach(btn => {
    btn.addEventListener('click', () => {
      const op = btn.getAttribute('data-op');
      state.exprTokens.push({ type: 'op', value: op });
      renderExpr();
    });
  });
  document.getElementById('btn-undo').addEventListener('click', () => {
    const tok = state.exprTokens.pop();
    // 如果撤销了数字，恢复对应卡牌可用
    if(tok && tok.type === 'num'){
      const btn = cardsEl.querySelector(`[data-index='${tok.index}']`);
      if(btn) btn.classList.remove('used');
    }
    renderExpr();
  });
  document.getElementById('btn-clear').addEventListener('click', () => {
    state.exprTokens = [];
    renderExpr();
    // 恢复所有卡牌
    cardsEl.querySelectorAll('.card').forEach(c => c.classList.remove('used'));
  });

  document.getElementById('btn-next').addEventListener('click', () => {
    // 将当前题目压入历史，便于返回上一题
    state.history.push({ numbers: state.numbers.slice(), display: state.display.slice(), hint: state.hint });
    newProblem();
  });

  // 上一题
  const prevBtn = document.getElementById('btn-prev');
  if(prevBtn){
    prevBtn.addEventListener('click', () => {
      if(!state.history.length){
        showToast('没有上一题');
        return;
      }
      const last = state.history.pop();
      state.numbers = last.numbers.slice();
      state.display = last.display.slice();
      state.hint = last.hint || '';
      state.exprTokens = [];
      renderCards();
      renderExpr();
      descEl.textContent = `请用 ${state.display.join('、')} 组成24（每张牌使用一次，可用括号）`;
      // 恢复卡牌状态
      cardsEl.querySelectorAll('.card').forEach(c => c.classList.remove('used'));
    });
  }

  document.getElementById('btn-submit').addEventListener('click', () => {
    const exprStr = tokensToExpr(state.exprTokens);
    // 提交时要求四张牌都使用一次
    if(!usedAllCardsOnce()){ showToast('请使用四张牌并构建完整表达式！'); return; }
    try{
      const val = eval(exprStr);
      const ok = Math.abs(val - 24) < 1e-6 && usedAllCardsOnce();
      state.stats.attempts += 1;
      if(ok){
        state.stats.correct += 1;
        showToast('恭喜，答对了！🎉');
        if(state.mode === 'comp' && state.timer){
          state.score += 1;
          scoreEl.textContent = state.score;
          newProblem();
        } else {
          // 自由模式：自动进入下一题
          newProblem();
        }
      } else {
        const displayVal = Math.round(val * 1000) / 1000;
        alert(`答案错误，当前计算结果为 ${displayVal}`);
        // 保留当前表达式，玩家返回自行调整
      }
      renderStats();
      saveStats();
      maybeMarkCheckin();
    }catch(e){
      showToast('表达式不合法，请检查括号与运算！');
    }
  });

  document.getElementById('btn-hint').addEventListener('click', () => {
    showToast(`参考解法：${state.hint}`);
  });

  // 时长滑块联动标签
  if(durationEl){
    durationEl.addEventListener('input', () => {
      const v = parseInt(durationEl.value, 10) || 60;
      durationLabelEl.textContent = `${v}s`;
    });
  }

  // 统计
  function renderStats(){
    const a = state.stats.attempts;
    const c = state.stats.correct;
    const acc = a > 0 ? Math.round((c/a)*100) : 0;
    statAttemptsEl.textContent = String(a);
    statCorrectEl.textContent = String(c);
    statAccuracyEl.textContent = `${acc}%`;
  }
  function loadStats(){
    try{
      const raw = localStorage.getItem('tf24_stats');
      if(raw){
        const obj = JSON.parse(raw);
        if(obj && typeof obj.attempts==='number' && typeof obj.correct==='number'){
          state.stats = obj;
        }
      }
    }catch(e){ /* ignore */ }
  }
  function saveStats(){
    try{
      localStorage.setItem('tf24_stats', JSON.stringify(state.stats));
    }catch(e){ /* ignore */ }
  }

  function todayStr(){
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function maybeMarkCheckin(){
    if(state.mode !== 'comp') return;
    const THRESHOLD = 50;
    if(state.stats.correct >= THRESHOLD){
      try{
        const ds = todayStr();
        const done = localStorage.getItem('tf24_checkin_done');
        if(done === ds) return; // 今日已打卡
        localStorage.setItem('tf24_checkin_done', ds);
      }catch(e){}
      showToast('打卡成功：完成50题 🎉');
    }
  }

  // 轻提示气泡
  function showToast(text){
    if(!toastEl) return alert(text);
    toastEl.textContent = text;
    toastEl.classList.remove('hidden');
    setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 1500);
  }

  function countUsedCards(){
    const used = {};
    state.exprTokens.forEach(t => { if(t.type==='num'){ used[t.index] = (used[t.index]||0)+1; } });
    return used;
  }
  function usedAllCardsOnce(){
    const used = countUsedCards();
    return [0,1,2,3].every(i => used[i] === 1);
  }

  function tokensToExpr(tokens){
    // 允许部分表达式实时显示
    const parts = tokens.map(t => {
      if(t.type==='num') return String(t.value);
      return t.value === '×' ? '*' : (t.value === '÷' ? '/' : t.value);
    });
    return parts.join('');
  }

  function renderExpr(){
    exprEl.textContent = tokensToExpr(state.exprTokens);
  }
})();