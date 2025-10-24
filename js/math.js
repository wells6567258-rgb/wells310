(function(){
  const TOTAL = 1000;
  const state = {
    mode: 'arith',
    grade: 3,
    problems: [],
    idx: 0,
    correct: 0,
    daily: false,
    wrongs: []
  };

  const problemEl = document.getElementById('problem');
  const answerEl = document.getElementById('answer');
  const labelModeEl = document.getElementById('label-mode');
  const labelGradeEl = document.getElementById('label-grade');
  const idxEl = document.getElementById('idx');
  const totalEl = document.getElementById('total');
  const correctEl = document.getElementById('correct');
  const accuracyEl = document.getElementById('accuracy');
  const toastEl = document.getElementById('toast');
  const dailyStatusEl = document.getElementById('daily-status');
  const padCanvas = document.getElementById('pad');
  let padCtx = null, padDown = false, lastX = 0, lastY = 0;
  let penSize = 6, penColor = '#111827';
  // 答案手写框
  const ansCanvas = document.getElementById('pad-ans');
  let ansCtx = null, ansDown = false; 
  let ansStrokes = []; // 每次抬笔为一个stroke: [{x,y},...]

  const btnHome = document.getElementById('btn-home'); if(btnHome) btnHome.addEventListener('click', () => window.location.href = 'index.html');
  const btnBack = document.getElementById('btn-back'); if(btnBack) btnBack.addEventListener('click', () => window.history.back());
  const modeArithEl = document.getElementById('mode-arith'); if(modeArithEl) modeArithEl.addEventListener('click', () => start('arith', false));
  const modeWordEl = document.getElementById('mode-word'); if(modeWordEl) modeWordEl.addEventListener('click', () => start('word', false));
  const btnDaily = document.getElementById('mode-daily'); if(btnDaily) btnDaily.addEventListener('click', () => start('arith', true));
  const btnSubmit = document.getElementById('btn-submit'); if(btnSubmit) btnSubmit.addEventListener('click', submit);
  const btnNext = document.getElementById('btn-next'); if(btnNext) btnNext.addEventListener('click', next);
  const btnPrev = document.getElementById('btn-prev'); if(btnPrev) btnPrev.addEventListener('click', prev);
  const btnHint = document.getElementById('btn-hint'); if(btnHint) btnHint.addEventListener('click', () => { const p = state.problems[state.idx]; showToast(p && p.hint ? `提示：${p.hint}` : '该题暂无提示'); });
  const gradeEl = document.getElementById('grade'); if(gradeEl) gradeEl.addEventListener('change', e => { state.grade = parseInt(e.target.value, 10); labelGradeEl.textContent = gradeLabel(state.grade); generateProblems(); render(); });
  const padAnsClearEl = document.getElementById('pad-ans-clear');
  const btnPadSubmitEl = document.getElementById('btn-pad-submit');
  if(padAnsClearEl) padAnsClearEl.addEventListener('click', clearAnswerPad);
  if(btnPadSubmitEl) btnPadSubmitEl.addEventListener('click', submitFromPad);

  // 旧版无容错事件绑定已移除，避免元素不存在时报错

  // 读取是否为每日打卡模式
  const params = new URLSearchParams(location.search);
  state.daily = params.get('daily') === '1';
  loadWrongs();
  checkDailyStatus();

  function checkDailyStatus(){
    const today = new Date().toDateString();
    const done = localStorage.getItem('dailyMathDone');
    if(done === today){
      try{
        const stats = JSON.parse(localStorage.getItem('dailyMathStats') || '{}');
        if(stats.date === today && dailyStatusEl){
          dailyStatusEl.textContent = `今日已完成 (${stats.correctAnswers}/${stats.totalProblems}题正确，准确率${stats.accuracy}%)`;
        } else if(dailyStatusEl){
          dailyStatusEl.textContent = '今日已完成';
        }
      } catch(e){
        if(dailyStatusEl){ dailyStatusEl.textContent = '今日已完成'; }
      }
      return true;
    }
    return false;
  }

  function start(mode, isDailyMode = false){
    state.mode = mode;
    state.daily = isDailyMode;
    if(isDailyMode){
      labelModeEl.textContent = '数学打卡';
      generateDailyProblems();
    } else {
      labelModeEl.textContent = mode === 'arith' ? '算数练习' : '应用题';
      generateProblems();
    }
    state.idx = 0;
    state.correct = 0;
    render();
  }

  function render(){
    const p = state.problems[state.idx];
    if(!p){ problemEl.textContent = '题库初始化中...'; return; }
    problemEl.textContent = `${state.idx+1}. ${p.text}`;
    idxEl.textContent = String(state.idx+1);
    totalEl.textContent = String(state.problems.length);
    correctEl.textContent = String(state.correct);
    const acc = Math.round((state.correct / Math.max(1, state.idx+1)) * 100);
    accuracyEl.textContent = `${acc}%`;
    if(dailyStatusEl){ dailyStatusEl.textContent = state.daily ? `进行中：${state.idx+1}/${state.problems.length}` : '未开始'; }
    answerEl.value = '';
    answerEl.focus();
  }

  function showToast(msg){
    if(!toastEl){ alert(msg); return; }
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    setTimeout(() => toastEl.style.display = 'none', 1500);
  }

  function next(){
    if(state.idx < state.problems.length - 1){ state.idx++; render(); }
  }
  function prev(){
    if(state.idx > 0){ state.idx--; render(); }
  }

  function submit(){
    const p = state.problems[state.idx];
    const ans = Number(answerEl.value);
    if(Number.isNaN(ans)){ showToast('请输入数字答案'); return; }
    if(Math.abs(ans - p.answer) < 1e-9){
      state.correct += 1;
      markCorrect(p);
      showToast('恭喜，答对了！🎉');
      const isLast = state.idx >= state.problems.length-1;
      if(isLast){
        if(state.daily){
          showToast('🎉 数学打卡完成！已完成60题练习');
          markDailyDone();
        } else {
          showToast('已完成本轮练习');
        }
      }
      clearAllPads();
      next();
    } else {
      addWrong(p);
      showToast('答案不正确，再试试！');
    }
  }

  function gradeLabel(g){ return g===3 ? '三年级' : g===4 ? '四年级' : '五年级'; }

  function generateProblems(){
    const list = [];
    const seed = Date.now() % 1000000;
    if(state.grade === 3){
      if(state.mode === 'arith'){
        const mothers = grade3BasicMothers();
        for(let t=0;t<mothers.length;t++){
          for(let i=0;i<200;i++){
            const rng = mulberry32(seed + t*1000 + i);
            list.push(mothers[t](rng));
          }
        }
      } else {
        const mothers = grade3AppliedMothers();
        for(let t=0;t<mothers.length;t++){
          for(let i=0;i<200;i++){
            const rng = mulberry32(seed + t*1000 + i);
            list.push(mothers[t](rng));
          }
        }
      }
    } else {
      if(state.mode === 'arith'){
        for(let t=0;t<5;t++){
          for(let i=0;i<200;i++){
            const rng = mulberry32(seed + t*1000 + i);
            list.push(makeArithByTemplate(t, rng, state.grade));
          }
        }
      } else {
        const templates = wordTemplates();
        for(let t=0;t<templates.length;t++){
          for(let i=0;i<200;i++){
            const rng = mulberry32(seed + t*1000 + i);
            list.push(templates[t](rng, state.grade));
          }
        }
      }
    }
    const wrongs = sampleWrongs(100, state.mode);
    for(let i=0;i<wrongs.length;i++){
      const pos = Math.min(list.length-1, i*5+3);
      list.splice(pos, 0, wrongs[i]);
    }
    shuffle(list);
    state.problems = list;
  }

  function generateDailyProblems(){
    const seed = Date.now() % 1000000;
    const arithNeed = 50, wordNeed = 10; // 修改为50道算术题+10道应用题
    const arith = sampleWrongs(15,'arith'); // 减少错题复习数量
    const word = sampleWrongs(3,'word');
    if(state.grade===3){
      const mA = grade3BasicMothers();
      const mW = grade3AppliedMothers();
      for(let i=arith.length;i<arithNeed;i++){ const t = i % mA.length; const rng = mulberry32(seed + i); arith.push(mA[t](rng)); }
      for(let i=word.length;i<wordNeed;i++){ const t = i % mW.length; const rng = mulberry32(seed + 2000 + i); word.push(mW[t](rng)); }
    } else {
      for(let i=arith.length;i<arithNeed;i++){ const rng = mulberry32(seed + i); arith.push(makeArithByTemplate(randInt(rng,0,4), rng, state.grade)); }
      const wTemps = wordTemplates();
      for(let i=word.length;i<wordNeed;i++){ const t = i % wTemps.length; const rng = mulberry32(seed + 2000 + i); word.push(wTemps[t](rng, state.grade)); }
    }
    state.problems = arith.concat(word);
    shuffle(state.problems);
    if(dailyStatusEl){ dailyStatusEl.textContent = `进行中：0/${state.problems.length}`; }
  }
  function markDailyDone(){
    const d = new Date();
    const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const completionData = {
      date: ds,
      totalProblems: state.problems.length,
      correctAnswers: state.correct,
      accuracy: Math.round((state.correct / state.problems.length) * 100)
    };
    try{ 
      localStorage.setItem('math_daily_done', ds);
      localStorage.setItem('dailyMathStats', JSON.stringify(completionData));
    }catch(e){}
    if(dailyStatusEl){ 
      dailyStatusEl.textContent = `今日已完成 (${completionData.correctAnswers}/${completionData.totalProblems}题正确，准确率${completionData.accuracy}%)`;
    }
  }

  // 算术母体（5类）
  function makeArithByTemplate(t, rng, grade){
    if(t===0){ // 两数加法
      const a = grade===3?randInt(rng,10,99):grade===4?randInt(rng,100,499):randInt(rng,200,900);
      const b = grade===3?randInt(rng,10,99):grade===4?randInt(rng,50,300):randInt(rng,100,500);
      return { text:`${a} + ${b} = ?`, answer:a+b, hint:'先对齐位数，十进制进位相加' };
    }
    if(t===1){ // 两数减法
      const a = grade===3?randInt(rng,20,99):grade===4?randInt(rng,120,600):randInt(rng,300,900);
      const b = randInt(rng,10,Math.max(10,a-10));
      return { text:`${a} - ${b} = ?`, answer:a-b, hint:'较大数减较小数，必要时借位' };
    }
    if(t===2){ // 乘法口诀/整十乘一位
      const a = grade===3?randInt(rng,2,9):grade===4?randInt(rng,10,20):randInt(rng,12,25);
      const b = grade===3?randInt(rng,2,9):randInt(rng,2,9);
      return { text:`${a} × ${b} = ?`, answer:a*b, hint:'先想乘法口诀，逐位相乘' };
    }
    if(t===3){ // 保证整除的除法
      const A = grade===3?randInt(rng,2,9):grade===4?randInt(rng,3,12):randInt(rng,4,20);
      const B = grade===3?randInt(rng,2,9):grade===4?randInt(rng,2,12):randInt(rng,2,20);
      return { text:`${A*B} ÷ ${B} = ?`, answer:A, hint:'先找被除数中的因数，整除得到商' };
    }
    // 先乘后加/减
    const a = grade===3?randInt(rng,2,9):randInt(rng,3,12);
    const b = grade===3?randInt(rng,2,9):randInt(rng,3,12);
    const c = grade===3?randInt(rng,5,30):randInt(rng,10,60);
    const add = randInt(rng,0,1)===1;
    const res = a*b + (add?c:-c);
    return { text:`${a} × ${b} ${add?'+':'-'} ${c} = ?`, answer:res, hint:'遵循先乘除后加减的运算顺序' };
  }

  // 应用题母体（5类，每类可出200题）
  function wordTemplates(){
    return [
      (rng,grade)=>{ const a=randInt(rng,3,9), price=randInt(rng,2,9)*5; return { text:`小明买了${a}张电影票，每张${price}元，一共多少钱？`, answer:a*price, hint:'总价=数量×单价' }; },
      (rng,grade)=>{ const apples=randInt(rng,15,60), share=randInt(rng,3,9); return { text:`${apples}个苹果平均分给${share}个同学，每人分到几个？(取整)`, answer:Math.floor(apples/share), hint:'平均分=总数÷人数（取整数）' }; },
      (rng,grade)=>{ const pens=randInt(rng,20,80), pack=randInt(rng,4,10); return { text:`有${pens}支铅笔，每盒装${pack}支，最多可以装满几盒？`, answer:Math.floor(pens/pack), hint:'满盒数=总数÷每盒' }; },
      (rng,grade)=>{ const speed=randInt(rng,3,9)*10, time=randInt(rng,2,9); return { text:`小华骑车速度${speed}千米/时，${time}小时骑行多少千米？`, answer:speed*time, hint:'路程=速度×时间' }; },
      (rng,grade)=>{ const a=randInt(rng,20,60), b=randInt(rng,10,30); return { text:`一个水桶可装${a}升水，倒出${b}升，还剩多少升？`, answer:a-b, hint:'剩余=总量−倒出' }; }
    ];
  }

  // 错题库
  function loadWrongs(){ try{ const raw = localStorage.getItem('math_wrongs'); state.wrongs = raw?JSON.parse(raw):[]; }catch(e){ state.wrongs = []; } }
  function saveWrongs(){ try{ localStorage.setItem('math_wrongs', JSON.stringify(state.wrongs)); }catch(e){} }
  function addWrong(p){ const key = `${p.text}|${p.answer}`; const idx = state.wrongs.findIndex(x=>x.key===key); if(idx>=0){ state.wrongs[idx].wrongTimes=(state.wrongs[idx].wrongTimes||0)+1; state.wrongs[idx].ts=Date.now(); } else { state.wrongs.push({ key, text:p.text, answer:p.answer, mode:state.mode, grade:state.grade, wrongTimes:1, ts:Date.now() }); } saveWrongs(); }
  function markCorrect(p){ const key = `${p.text}|${p.answer}`; const idx = state.wrongs.findIndex(x=>x.key===key); if(idx>=0){ state.wrongs[idx].wrongTimes = Math.max(0,(state.wrongs[idx].wrongTimes||1)-1); if(state.wrongs[idx].wrongTimes===0){ state.wrongs.splice(idx,1); } saveWrongs(); } }
  function sampleWrongs(max, mode){ const arr = state.wrongs.filter(w=>w.mode===mode).sort((a,b)=>b.wrongTimes-a.wrongTimes || b.ts-a.ts); return arr.slice(0, max).map(w=>({ text:w.text, answer:w.answer, hint:'复刷错题：回忆上次失误点' })); }

  // 手写草稿板
  function initPad(){
    if(!padCanvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = padCanvas.getBoundingClientRect();
    padCanvas.width = Math.floor(rect.width * dpr);
    padCanvas.height = Math.floor(rect.height * dpr);
    padCtx = padCanvas.getContext('2d');
    padCtx.scale(dpr, dpr);
    padCtx.lineCap = 'round';
    padCtx.lineJoin = 'round';

    const getPos = (e) => {
      const r = padCanvas.getBoundingClientRect();
      const x = (e.clientX ?? e.touches?.[0]?.clientX) - r.left;
      const y = (e.clientY ?? e.touches?.[0]?.clientY) - r.top;
      return {x,y};
    };

    const down = (e) => { e.preventDefault(); padDown = true; const p = getPos(e); lastX=p.x; lastY=p.y; };
    const move = (e) => { if(!padDown) return; const p = getPos(e); padCtx.strokeStyle = penColor; padCtx.lineWidth = penSize; padCtx.beginPath(); padCtx.moveTo(lastX,lastY); padCtx.lineTo(p.x,p.y); padCtx.stroke(); lastX=p.x; lastY=p.y; };
    const up = () => { padDown=false; };

    padCanvas.addEventListener('pointerdown', down);
    padCanvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);

    const sizeEl = document.getElementById('pad-size');
    const colorEl = document.getElementById('pad-color');
    const clearEl = document.getElementById('pad-clear');
    if(sizeEl) sizeEl.addEventListener('input', e=>{ penSize = Number(e.target.value); });
    if(colorEl) colorEl.addEventListener('input', e=>{ penColor = e.target.value; });
    if(clearEl) clearEl.addEventListener('click', ()=>{ padCtx.clearRect(0,0,padCanvas.width,padCanvas.height); });

    window.addEventListener('resize', () => { initPad(); });
  }

  // 初始化答案手写框（单笔数字识别）
  function initAnswerPad(){
    if(!ansCanvas) return;
    ansCtx = ansCanvas.getContext('2d');
    ansCtx.lineCap = 'round';
    ansCtx.lineJoin = 'round';
    const getPosA = (e) => {
      const r = ansCanvas.getBoundingClientRect();
      const x = (e.clientX ?? e.touches?.[0]?.clientX) - r.left;
      const y = (e.clientY ?? e.touches?.[0]?.clientY) - r.top;
      return {x,y};
    };
    const downA = (e) => { e.preventDefault(); ansDown = true; const p=getPosA(e); ansCtx.strokeStyle = '#111827'; ansCtx.lineWidth = 6; ansCtx.beginPath(); ansCtx.moveTo(p.x,p.y); ansStrokes.push([{x:p.x,y:p.y}]); };
    const moveA = (e) => { if(!ansDown) return; const p=getPosA(e); ansCtx.lineTo(p.x,p.y); ansCtx.stroke(); const cur = ansStrokes[ansStrokes.length-1]; cur.push({x:p.x,y:p.y}); };
    const upA = () => { ansDown=false; };
    ansCanvas.addEventListener('pointerdown', downA);
    ansCanvas.addEventListener('pointermove', moveA);
    window.addEventListener('pointerup', upA);
  }

  function clearAnswerPad(){ if(!ansCanvas||!ansCtx) return; ansCtx.clearRect(0,0,ansCanvas.width,ansCanvas.height); ansStrokes = []; }
  function clearAllPads(){ if(padCtx&&padCanvas) padCtx.clearRect(0,0,padCanvas.width,padCanvas.height); clearAnswerPad(); }

  // 识别流程：将每个 stroke 识别为一个数字，拼接为整数
  function submitFromPad(){
    const digits = [];
    for(let s of ansStrokes){ const res = recognizeDigit(s); if(!res || res.distance > DIGIT_ACCEPT_DIST){ showToast('无法识别，请重新书写（请使用单笔数字，尽量规范）'); return; } digits.push(res.label); }
    if(digits.length===0){ showToast('未检测到手写内容'); return; }
    const numStr = digits.join('');
    const val = Number(numStr);
    if(Number.isNaN(val)){ showToast('无法识别为数字，请重写'); return; }
    answerEl.value = String(val);
    submit();
  }

  // $1 单笔识别实现（仅用于 0-9）
  const DIGIT_SIZE = 100;
  const DIGIT_ACCEPT_DIST = 16; // 距离阈值（越小越严格）
  const DIGIT_TEMPLATES = buildDigitTemplates();
  function recognizeDigit(points){
    const pts = normalize(points);
    let best = {label:null, distance:Infinity};
    for(const tpl of DIGIT_TEMPLATES){ const d = pathDistance(pts, tpl.points); if(d<best.distance){ best={label:tpl.label, distance:d}; } }
    return best.label?best:null;
  }
  function normalize(points){
    const pts = resample(points, 64);
    const c = centroid(pts);
    const bb = boundingBox(pts);
    const scale = Math.max(bb.w, bb.h) || 1;
    const norm = pts.map(p=>({ x:(p.x - c.x)/scale*DIGIT_SIZE, y:(p.y - c.y)/scale*DIGIT_SIZE }));
    return norm;
  }
  function resample(points, n){
    const src = points.map(p=>({x:p.x, y:p.y}));
    const I = pathLength(src)/(n-1);
    const newPts=[src[0]]; let D=0;
    for(let i=1;i<src.length;i++){
      const d=dist(src[i-1], src[i]);
      if(D + d >= I){
        const qx = src[i-1].x + (I - D)/d * (src[i].x - src[i-1].x);
        const qy = src[i-1].y + (I - D)/d * (src[i].y - src[i-1].y);
        const q = {x:qx, y:qy};
        newPts.push(q);
        src.splice(i,0,q);
        D=0;
      } else { D += d; }
    }
    while(newPts.length<n){ newPts.push(src[src.length-1]); }
    return newPts;
  }
  function pathLength(pts){ let d=0; for(let i=1;i<pts.length;i++){ d+=dist(pts[i-1], pts[i]); } return d; }
  function dist(a,b){ const dx=a.x-b.x, dy=a.y-b.y; return Math.hypot(dx,dy); }
  function centroid(pts){ let x=0,y=0; for(const p of pts){ x+=p.x; y+=p.y; } return {x:x/pts.length, y:y/pts.length}; }
  function boundingBox(pts){ let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity; for(const p of pts){ if(p.x<minX)minX=p.x; if(p.y<minY)minY=p.y; if(p.x>maxX)maxX=p.x; if(p.y>maxY)maxY=p.y; } return {x:minX,y:minY,w:maxX-minX,h:maxY-minY}; }
  function pathDistance(a,b){ let d=0; for(let i=0;i<a.length;i++){ d += dist(a[i], b[i]); } return d/a.length; }
  function buildDigitTemplates(){
    const t=[];
    // 0：椭圆一笔
    t.push({label:'0', points: circlePoints(0,0,45,60,64)});
    // 1：竖线一笔
    t.push({label:'1', points: linePoints(-5,-40,-5,40,64)});
    // 2：上弧+斜线+底横，合成一条曲线
    t.push({label:'2', points: mergePaths([arcPoints(-20,-20,20,20,Math.PI*1.1,0,24), linePoints(20,-10,-20,30,24), linePoints(-20,30,20,30,16)])});
    // 3：两段右半圆
    t.push({label:'3', points: mergePaths([arcPoints(-10,-25,25,25,Math.PI*1.1,Math.PI*1.9,32), arcPoints(-10,15,25,25,Math.PI*1.1,Math.PI*1.9,32)])});
    // 4：斜线+竖线+横线（连笔）
    t.push({label:'4', points: mergePaths([linePoints(20,-40,-10,10,24), linePoints(-10,-40,-10,40,20), linePoints(-20,10,20,10,20)])});
    // 5：顶横+左竖弧+底横
    t.push({label:'5', points: mergePaths([linePoints(-20,-30,20,-30,16), linePoints(-20,-30,-20,10,12), arcPoints(-5,10,25,25,Math.PI,Math.PI*2,20), linePoints(-10,35,20,35,16)])});
    // 6：左弧到底+底小圈
    t.push({label:'6', points: mergePaths([arcPoints(0,-15,25,25,Math.PI*1.2,Math.PI*2.1,32), arcPoints(0,15,20,20,Math.PI,Math.PI*2,32)])});
    // 7：顶横+斜线
    t.push({label:'7', points: mergePaths([linePoints(-20,-30,20,-30,24), linePoints(20,-30,-10,40,40)])});
    // 8：上小圈+下大圈（连笔）
    t.push({label:'8', points: mergePaths([circlePoints(0,-15,18,18,32), circlePoints(0,25,24,24,32)])});
    // 9：上圈+右下竖
    t.push({label:'9', points: mergePaths([circlePoints(0,-10,20,20,40), linePoints(10,-5,10,35,24)])});
    // 统一归一化
    for(const d of t){ d.points = normalize(d.points.map(p=>({x:p.x,y:p.y}))); }
    return t;
  }
  function circlePoints(cx,cy,rx,ry,n){ const pts=[]; for(let i=0;i<n;i++){ const th = (i/(n-1))*Math.PI*2; pts.push({x:cx+Math.cos(th)*rx, y:cy+Math.sin(th)*ry}); } return pts; }
  function linePoints(x1,y1,x2,y2,n){ const pts=[]; for(let i=0;i<n;i++){ const t=i/(n-1); pts.push({x:x1+(x2-x1)*t, y:y1+(y2-y1)*t}); } return pts; }
  function arcPoints(cx,cy,rx,ry,start,end,n){ const pts=[]; for(let i=0;i<n;i++){ const th = start + (i/(n-1))*(end-start); pts.push({x:cx+Math.cos(th)*rx, y:cy+Math.sin(th)*ry}); } return pts; }
  function mergePaths(list){ return list.flat(); }

  // 进入页面：若为每日打卡，先构建65题集
  initPad();
  initAnswerPad();
  start('arith');
})();


function randInt(rng, min, max){ return Math.floor(rng()*(max-min+1))+min; }
function mulberry32(a){ return function(){ var t = a += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; } }
function shuffle(arr){ for(let i=arr.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const tmp=arr[i]; arr[i]=arr[j]; arr[j]=tmp; } }

// === 三年级母题库（基础口算 12 类）===
function grade3BasicMothers(){
  return [
    // 1 加法（尽量产生进位）
    (rng)=>{ let a=randInt(rng,10,99), b=randInt(rng,10,99); let tries=0; while((a%10 + b%10) < 10 && tries++<5){ b=randInt(rng,10,99);} return { text:`${a} + ${b} = ?`, answer:a+b, hint:'个位满十进一' }; },
    // 2 减法（尽量产生借位）
    (rng)=>{ let a=randInt(rng,30,99), b=randInt(rng,10,a-1); let tries=0; while((a%10) >= (b%10) && tries++<5){ b=randInt(rng,10,a-1);} return { text:`${a} - ${b} = ?`, answer:a-b, hint:'不够减向前一位借1当10' }; },
    // 3 两位数×一位数
    (rng)=>{ const a=randInt(rng,10,99), b=randInt(rng,2,9); return { text:`${a} × ${b} = ?`, answer:a*b, hint:'逐位相乘，满十进位' }; },
    // 4 整除的除法（两因数）
    (rng)=>{ const B=randInt(rng,2,9), A=randInt(rng,2,9); return { text:`${A*B} ÷ ${B} = ?`, answer:A, hint:'被除数=两个因数乘积，商=另一个因数' }; },
    // 5 整百×一位数
    (rng)=>{ const hundred=randInt(rng,1,9)*100, d=randInt(rng,2,9); return { text:`${hundred} × ${d} = ?`, answer:hundred*d, hint:'百位乘一位，结果仍是整百' }; },
    // 6 加法估算（四舍五入到整十）
    (rng)=>{ const a=randInt(rng,30,99), b=randInt(rng,20,79); const est = Math.round(a/10)*10 + Math.round(b/10)*10; return { text:`${a} + ${b} ≈ ?`, answer:est, hint:'先四舍五入到整十再相加' }; },
    // 7 乘法估算（被乘数取整十）
    (rng)=>{ const a=randInt(rng,30,99), b=randInt(rng,2,9); const est = Math.round(a/10)*10 * b; return { text:`${a} × ${b} ≈ ?`, answer:est, hint:'被乘数取最近的整十' }; },
    // 8 同分母分数相加（凑成1）
    (rng)=>{ const d=randInt(rng,5,9); const a=randInt(rng,1,d-1); const b=d-a; return { text:`${a}/${d} + ${b}/${d} = ?`, answer:1, hint:'同分母分子相加；此类题结果为1' }; },
    // 9 十的倍数除以一位数（整十商）
    (rng)=>{ let t=randInt(rng,12,30); const divisors=[2,3,4,5,6]; let B=divisors[randInt(rng,0,divisors.length-1)]; let tries=0; while(t % B !== 0 && tries++<10){ t=randInt(rng,12,30); B=divisors[randInt(rng,0,divisors.length-1)]; } const ans=(t/B)*10; return { text:`${t*10} ÷ ${B} = ?`, answer:ans, hint:'先算十位个数÷除数，再乘以10' }; },
    // 10 分→秒
    (rng)=>{ const m=randInt(rng,1,9); return { text:`${m}分 = ( ) 秒`, answer:m*60, hint:'1分=60秒' }; },
    // 11 千米→米
    (rng)=>{ const k=randInt(rng,1,9); return { text:`${k}千米 = ( ) 米`, answer:k*1000, hint:'1千米=1000米' }; },
    // 12 吨→千克
    (rng)=>{ const t=randInt(rng,1,9); return { text:`${t}吨 = ( ) 千克`, answer:t*1000, hint:'1吨=1000千克' }; }
  ];
}

// === 三年级母题库（应用题 14 类，均为数字答案）===
function grade3AppliedMothers(){
  return [
    // 16 竖式加法（3位数+3位数）
    (rng)=>{ const a=randInt(rng,100,999), b=randInt(rng,100,999); return { text:`列竖式计算：${a} + ${b} = ?`, answer:a+b, hint:'相同数位对齐，从个位加起，满十进一' }; },
    // 17 竖式减法（确保可能借位）
    (rng)=>{ let a=randInt(rng,300,999), b=randInt(rng,100,a-1); return { text:`列竖式计算：${a} - ${b} = ?`, answer:a-b, hint:'相同数位对齐，从个位减起，不够减时借位' }; },
    // 18 竖式乘法（3位数×一位数）
    (rng)=>{ const a=randInt(rng,100,999), b=randInt(rng,2,9); return { text:`列竖式计算：${a} × ${b} = ?`, answer:a*b, hint:'从个位乘起，逐位相乘' }; },
    // 19 脱式：a×b - c
    (rng)=>{ const a=randInt(rng,10,50), b=randInt(rng,2,9), c=randInt(rng,100,500); return { text:`脱式计算：${a} × ${b} - ${c} = ?`, answer:a*b - c, hint:'先算乘法，再算减法' }; },
    // 20 脱式：(a+b) ÷ c（整除）
    (rng)=>{ const c=randInt(rng,2,9); const a=randInt(rng,20,90), b=randInt(rng,10,80); const sum=a+b - (a+b)%c; return { text:`脱式计算：(${a} + ${b}) ÷ ${c} = ?`, answer:sum/c, hint:'先算括号内加法，再除以c' }; },
    // 21 倍数问题
    (rng)=>{ const t=randInt(rng,4,12), m=randInt(rng,2,9); return { text:`动物园里有${t}只东北虎，猴子的数量是东北虎的${m}倍。猴子有多少只？`, answer:t*m, hint:'倍数乘法：数量×倍数' }; },
    // 22 归总（每天n，7天总量）
    (rng)=>{ const n=randInt(rng,5,12); return { text:`一个工人一天能组装${n}个玩具，照这样计算，一周（7天）能组装多少个玩具？`, answer:n*7, hint:'总量=单日×天数' }; },
    // 23 长方形周长
    (rng)=>{ const L=randInt(rng,60,200), W=randInt(rng,40,150); return { text:`一个长方形操场长${L}米，宽${W}米。周长是多少米？`, answer:2*(L+W), hint:'周长=(长+宽)×2' }; },
    // 24 集合并集（含重复）
    (rng)=>{ const A=randInt(rng,20,45), B=randInt(rng,15,40), X=randInt(rng,5,Math.min(15,Math.min(A,B))); return { text:`音乐小组${A}人，美术小组${B}人，其中${X}人两个都参加。两组总人数是多少？`, answer:A+B-X, hint:'总人数=两组人数之和−重复人数' }; },
    // 26 平均每盒价格
    (rng)=>{ const boxes=randInt(rng,2,6), perBox=randInt(rng,6,12), total=randInt(rng,40,160); const totalFixed = total - (total % (boxes*perBox)); return { text:`妈妈买了${boxes}箱牛奶，每箱有${perBox}盒，总价${totalFixed}元。平均每盒多少元？`, answer: totalFixed/(boxes*perBox), hint:'单价=总价÷总盒数' }; },
    // 27 等量代换（求□）
    (rng)=>{ const o=randInt(rng,3,9), s=randInt(rng,12,22); const t=s+o; return { text:`已知：○ + ○ + □ = ${t}，○ + □ = ${s}。求□的值。`, answer: s - o, hint:'由第二式代入第一式，解出未知数' }; },
    // 28 租船最省钱（每条坐满，求最小租金）
    (rng)=>{ const P=randInt(rng,20,40); const cost = (p)=>{ let best=Infinity; for(let x=0; x<=Math.floor(p/6); x++){ const rem = p - 6*x; if(rem % 4 === 0){ const y = rem/4; const c = 10*x + 8*y; if(c < best) best = c; } } return best; }; const best = cost(P); return { text:`有${P}位游客需要租船游玩。大船每艘限乘6人(10元/艘)，小船每艘限乘4人(8元/艘)。若每条船都坐满，最少租金是多少元？`, answer: best, hint:'枚举满足 6x+4y=P 的组合，取 10x+8y 最小值' }; },
    // 29 分数的简单应用
    (rng)=>{ const L=randInt(rng,12,36), d=randInt(rng,3,9); const a=randInt(rng,1,d-1); const unit = L - (L % d); return { text:`一根绳子长${unit}米，用去了它的 ${a}/${d}，用去了多少米？`, answer: (unit/d)*a, hint:'先求一份：总长÷分母，再乘以分子' }; },
    // 30 植树问题（两端都栽）
    (rng)=>{ const len=randInt(rng,30,100), gap=randInt(rng,3,10); const length = len - (len % gap); return { text:`在一条长${length}米的小路一边植树，每隔${gap}米栽一棵（两端都要栽）。一共多少棵树？`, answer: (length/gap)+1, hint:'棵数=间隔数+1；间隔数=总长÷间隔' }; }
  ];
}