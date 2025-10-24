(function(){
  // ==== 状态与元素 ====
  const state = {
    todayKey: null,
    words: [],
    groups: { A: [], B: [] },
    currentGroup: null,
    step: 'idle', // 'study' | 'review' | 'dict'
    idx: 0,
    attempts: 0,
    successCount: 0,
    attemptScores: [],
    records: {}, // wordId -> { pronouncePass, pronounceTries, dictCorrect, scores:[], successCount }
    media: { stream: null, recorder: null, chunks: [], blob: null },
    recog: { active: false, transcript: '' },
    recOn: false
  };

  const btnHome = document.getElementById('btn-home');
  const btnBack = document.getElementById('btn-back');
  const toastEl = document.getElementById('toast');

  const enterA = document.getElementById('enter-group-a');
  const enterB = document.getElementById('enter-group-b');

  const studyPanel = document.getElementById('study-panel');
  const reviewPanel = document.getElementById('review-panel');
  const dictPanel = document.getElementById('dict-panel');
  const summaryPanel = document.getElementById('summary-panel');

  const groupLabel = document.getElementById('group-label');
  const wordIndexEl = document.getElementById('word-index');
  const attemptLabel = document.getElementById('attempt-label');
  const feedbackEl = document.getElementById('feedback');
  const overallProgressEl = document.getElementById('overall-progress');

  const wordEn = document.getElementById('word-en');
   const wordIpa = document.getElementById('word-ipa');
   const wordCn = document.getElementById('word-cn');
   const wordSent = document.getElementById('word-sent');
   const wordSentCn = document.getElementById('word-sent-cn');
  const player = document.getElementById('player');

  const btnPlay = document.getElementById('btn-play');
  const btnPlaySent = document.getElementById('btn-play-sent');
  const btnRec = document.getElementById('btn-rec');
  const btnReplay = document.getElementById('btn-replay');
  const btnNext = document.getElementById('btn-next');

  const flashCard = document.getElementById('flash-card');
  const flashIndexEl = document.getElementById('flash-index');
  const reviewGroupEl = document.getElementById('review-group');
  const flashPrev = document.getElementById('flash-prev');
  const flashNext = document.getElementById('flash-next');
  const flashDone = document.getElementById('flash-done');

  const dictGroupEl = document.getElementById('dict-group');
  const dictIndexEl = document.getElementById('dict-index');
  const dictPrompt = document.getElementById('dict-prompt');
  const dictInput = document.getElementById('dict-input');
  const dictSubmit = document.getElementById('dict-submit');

  const summaryText = document.getElementById('summary-text');
  const btnFinish = document.getElementById('btn-finish');

  // ==== 工具 ====
  function todayStr(){ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
  function showToast(t){ if(!toastEl){ alert(t); return; } toastEl.textContent=t; toastEl.style.display='block'; setTimeout(()=>toastEl.style.display='none',1500); }
  function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } }
  function norm(s){ return (s||'').trim().toLowerCase(); }
  function similarity(a,b){ // 简单编辑距离相似度
    a=norm(a); b=norm(b); if(!a||!b) return 0;
    const dp=Array(a.length+1).fill(0).map(()=>Array(b.length+1).fill(0));
    for(let i=0;i<=a.length;i++) dp[i][0]=i; for(let j=0;j<=b.length;j++) dp[0][j]=j;
    for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++){
      dp[i][j]=Math.min(dp[i-1][j]+1, dp[i][j-1]+1, dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    }
    const dist=dp[a.length][b.length]; const maxLen=Math.max(a.length,b.length);
    return 1 - (dist/maxLen);
  }

  // ==== 单词库（示例数据，3年级常见基础词）====
  const WORD_LIB_3 = [
    { id:'apple', en:'apple', cn:'苹果', ipa:'[ˈæpl]', sent:'I like to eat an apple.' },
    { id:'banana', en:'banana', cn:'香蕉', ipa:'[bəˈnænə]', sent:'The monkey eats a banana.' },
    { id:'cat', en:'cat', cn:'猫', ipa:'[kæt]', sent:'The cat is sleeping.' },
    { id:'dog', en:'dog', cn:'狗', ipa:'[dɔːg]', sent:'The dog runs fast.' },
    { id:'bird', en:'bird', cn:'鸟', ipa:'[bɜːd]', sent:'A bird can fly.' },
    { id:'fish', en:'fish', cn:'鱼', ipa:'[fɪʃ]', sent:'There is a fish in the pond.' },
    { id:'book', en:'book', cn:'书', ipa:'[bʊk]', sent:'This is my favorite book.' },
    { id:'pen', en:'pen', cn:'钢笔', ipa:'[pen]', sent:'I write with a pen.' },
    { id:'school', en:'school', cn:'学校', ipa:'[skuːl]', sent:'We go to school every day.' },
    { id:'teacher', en:'teacher', cn:'老师', ipa:'[ˈtiːtʃə]', sent:'The teacher is kind.' },
    { id:'student', en:'student', cn:'学生', ipa:'[ˈstjuːdnt]', sent:'I am a student.' },
    { id:'water', en:'water', cn:'水', ipa:'[ˈwɔːtə]', sent:'Drink more water.' },
    { id:'milk', en:'milk', cn:'牛奶', ipa:'[mɪlk]', sent:'Milk is good for you.' },
    { id:'bread', en:'bread', cn:'面包', ipa:'[bred]', sent:'I eat bread for breakfast.' },
    { id:'egg', en:'egg', cn:'鸡蛋', ipa:'[eɡ]', sent:'He has an egg.' },
    { id:'family', en:'family', cn:'家庭', ipa:'[ˈfæməli]', sent:'I love my family.' },
    { id:'friend', en:'friend', cn:'朋友', ipa:'[frend]', sent:'My friend is helpful.' },
    { id:'happy', en:'happy', cn:'快乐', ipa:'[ˈhæpi]', sent:'I am happy today.' },
    { id:'color', en:'color', cn:'颜色', ipa:'[ˈkʌlə]', sent:'What is your favorite color?' },
    { id:'green', en:'green', cn:'绿色', ipa:'[griːn]', sent:'The grass is green.' }
  ];

  // ==== 初始化每日单词 ====
  function loadDaily(){
    const key = `en_daily_words_${todayStr()}`;
    state.todayKey = key;
    try{
      const raw = localStorage.getItem(key);
      if(raw){ state.words = JSON.parse(raw); }
      else {
        const pool = [...WORD_LIB_3]; shuffle(pool);
        state.words = pool.slice(0,10);
        localStorage.setItem(key, JSON.stringify(state.words));
      }
    }catch(e){ state.words = [...WORD_LIB_3].slice(0,10); }
    state.groups.A = state.words.slice(0,5);
    state.groups.B = state.words.slice(5,10);
    updateOverallProgress();
  }

  function updateOverallProgress(){
    const rec = readProgress();
    const done = Object.values(rec).filter(r=>r.dictCorrect===true).length;
    overallProgressEl.textContent = `已完成 ${done}/10`;
  }

  function readProgress(){
    try{ const raw = localStorage.getItem('en_daily_progress'); return raw?JSON.parse(raw):{}; }catch(e){ return {}; }
  }
  function writeProgress(obj){ try{ localStorage.setItem('en_daily_progress', JSON.stringify(obj)); }catch(e){} }
  function markCheckin(){ try{ localStorage.setItem('en_daily_done', todayStr()); }catch(e){} }

  // ==== TTS 播放 ====
  function playTTS(text){
    try{
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = 0.95; u.pitch = 1.0;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }catch(e){ showToast('不支持语音合成，已跳过播放'); }
  }

  // ==== 录音 + 识别（简化）====
  let recognition;
  function startRecognition(){
    try{
      const R = window.SpeechRecognition || window.webkitSpeechRecognition;
      if(!R){ state.recog.active=false; state.recog.transcript=''; return; }
      recognition = new R(); recognition.lang='en-US'; recognition.interimResults=false; recognition.maxAlternatives=1;
      recognition.onresult = (ev)=>{ const txt = ev.results[0][0].transcript||''; state.recog.transcript=txt; };
      recognition.onerror = ()=>{ /* ignore */ };
      recognition.onend = ()=>{ /* stop */ };
      state.recog.active=true; state.recog.transcript=''; recognition.start();
    }catch(e){ state.recog.active=false; state.recog.transcript=''; }
  }
  function stopRecognition(){ try{ if(recognition){ recognition.stop(); } }catch(e){}
    state.recog.active=false; }

  async function startRecording(){
    try{
      state.media.stream = await navigator.mediaDevices.getUserMedia({ audio:true });
      state.media.recorder = new MediaRecorder(state.media.stream);
      state.media.chunks = []; state.media.blob=null;
      state.media.recorder.ondataavailable = (e)=>{ if(e.data.size>0) state.media.chunks.push(e.data); };
      state.media.recorder.onstop = ()=>{
        state.media.blob = new Blob(state.media.chunks, { type:'audio/webm' });
        const url = URL.createObjectURL(state.media.blob);
        player.src = url; player.style.display='block';
        btnReplay.disabled = false;
      };
      state.media.recorder.start();
      startRecognition();
      state.recOn = true;
      btnRec.textContent = '停止录音';
      feedbackEl.textContent = '录音中…请跟读单词';
      btnNext.disabled = true; // 强制完成3次后才可下一题
    }catch(e){ feedbackEl.textContent='录音失败：请检查麦克风权限'; }
  }
  function stopRecording(){
    try{ if(state.media.recorder && state.media.recorder.state!=='inactive') state.media.recorder.stop(); }catch(e){}
    try{ if(state.media.stream) state.media.stream.getTracks().forEach(t=>t.stop()); }catch(e){}
    stopRecognition();
    state.recOn = false;
    btnRec.textContent = '开始录音';
    checkPronounce();
  }

  function replay(){ if(player.src){ player.play(); } }

  // ==== 发音检查与评分（新规则：读满3次可下一题；满分直接跳转；识别对比整句）====
  function checkPronounce(){
    const word = currentWord();
    const recTxt = state.recog.transcript || '';
    const sim = similarity(recTxt, word.sent || word.en);
    const score10 = Math.max(1, Math.min(10, Math.round(sim*10)));

    // 记录尝试
    state.attempts += 1;
    state.successCount = state.attempts; // 成功不再看分，仅累计次数
    state.attemptScores.push(score10);
    attemptLabel.textContent = String(state.attempts);

    // 评分反馈
    feedbackEl.textContent = recTxt ? `识别为：${recTxt}，本次得分 ${score10}/10` : `未识别到语音，本次得分 ${score10}/10（请重试）`;

    const prog = readProgress(); const id = word.id;
    prog[id] = prog[id] || { pronounceTries:0, pronouncePass:false, dictCorrect:false, scores:[], successCount:0 };

    // 满分：直接进入下一单词
    if(score10 === 10){
      prog[id].scores = state.attemptScores.slice();
      prog[id].successCount = 3;
      prog[id].pronounceTries = 3;
      prog[id].pronouncePass = true;
      writeProgress(prog);
      showToast('满分！直接进入下一单词');
      nextWord();
      return;
    }

    // 未满分：仅累计次数，3次后解锁下一单词
    prog[id].scores = state.attemptScores.slice();
    prog[id].successCount = state.successCount;
    prog[id].pronounceTries = state.attempts;

    if(state.attempts >= 3){
      prog[id].pronouncePass = true;
      writeProgress(prog);
      btnNext.disabled = false;
      showToast('已连续读 3 次，可进入下一单词');
    } else {
      prog[id].pronouncePass = false;
      writeProgress(prog);
      btnNext.disabled = true;
      showToast(`第 ${state.attempts} 次完成，继续跟读至 3 次`);
    }
  }

  // ==== 学习流程 ====
  function currentWord(){ const arr = state.groups[state.currentGroup]; return arr[state.idx]; }
  function renderStudy(){
    const w = currentWord(); if(!w) return;
    groupLabel.textContent = `Group ${state.currentGroup}`;
    wordIndexEl.textContent = String(state.idx+1);
    // 重置尝试次数、成功次数、评分与识别文本
     state.attempts = 0;
     state.successCount = 0;
     state.attemptScores = [];
     state.recog.transcript = '';
     attemptLabel.textContent = '0';
    wordEn.textContent = w.en; wordIpa.textContent = w.ipa; wordCn.textContent = w.cn; wordSent.textContent = w.sent;
     wordSentCn.textContent = w.sentCn ? w.sentCn : (w.cn ? `释义：${w.cn}` : '');
     feedbackEl.textContent = '点击“播放发音”或“播放整句”，然后跟读整句。'; player.style.display='none'; player.src='';
     // 初始化按钮状态
     btnReplay.disabled = true;
     btnNext.disabled = true;
     btnRec.textContent = '开始录音';
     studyPanel.style.display='block'; reviewPanel.style.display='none'; dictPanel.style.display='none'; summaryPanel.style.display='none';
   }
   function nextWord(){
    state.attempts = 0;
    if(state.idx < state.groups[state.currentGroup].length-1){ state.idx++; renderStudy(); }
    else { // 进入记忆复习
      startReview();
    }
  }

  // ==== 记忆复习 ====
  let flashIdx = 0;
  function startReview(){
    state.step='review'; flashIdx=0;
    reviewGroupEl.textContent = `Group ${state.currentGroup}`;
    studyPanel.style.display='none'; reviewPanel.style.display='block'; dictPanel.style.display='none'; summaryPanel.style.display='none';
    renderFlash();
  }
  function renderFlash(){
    const arr = state.groups[state.currentGroup]; const w = arr[flashIdx];
    flashIndexEl.textContent = String(flashIdx+1);
    flashCard.innerHTML = `<div class="text-3xl font-extrabold">${w.en}</div>
      <div class="text-gray-600 mt-1">${w.ipa}</div>
      <div class="text-gray-700 mt-2">${w.cn}</div>
      <div class="text-gray-600 mt-2 text-sm">${w.sent}</div>`;
  }

  // ==== 默写 ====
  function startDict(){
    state.step='dict'; state.idx=0;
    dictGroupEl.textContent = `Group ${state.currentGroup}`;
    studyPanel.style.display='none'; reviewPanel.style.display='none'; dictPanel.style.display='block'; summaryPanel.style.display='none';
    renderDict();
  }
  function renderDict(){
    const w = currentWord(); if(!w) return;
    dictIndexEl.textContent = String(state.idx+1);
    // 随机使用中文或音标作为提示
    const useIPA = Math.random() < 0.5;
    dictPrompt.textContent = useIPA ? `请写出英文：${w.ipa}` : `请写出英文：${w.cn}`;
    dictInput.value=''; dictFeedback.textContent='—';
  }
  function submitDict(){
    const w = currentWord(); const ans = norm(dictInput.value);
    const ok = ans === norm(w.en);
    dictFeedback.textContent = ok ? '✅ 正确！' : `❌ 错误，正确答案：${w.en}`;
    const prog = readProgress(); const id = w.id;
    prog[id] = prog[id] || { pronounceTries:0, pronouncePass:false, dictCorrect:false };
    prog[id].dictCorrect = ok; writeProgress(prog); updateOverallProgress();
    setTimeout(()=>{
      if(state.idx < state.groups[state.currentGroup].length-1){ state.idx++; renderDict(); }
      else { // 当前组完成
        if(state.currentGroup==='A'){ // 进入B
          state.currentGroup='B'; state.step='study'; state.idx=0; renderStudy(); }
        else { // 全部完成
          renderSummary(); }
      }
    }, 600);
  }

  // ==== 总结 ====
  function renderSummary(){
    studyPanel.style.display='none'; reviewPanel.style.display='none'; dictPanel.style.display='none'; summaryPanel.style.display='block';
    const prog = readProgress();
    const ids = state.words.map(w=>w.id);
    const pronouncePass = ids.filter(id=>prog[id]&&prog[id].pronouncePass).length;
    const dictCorrect = ids.filter(id=>prog[id]&&prog[id].dictCorrect).length;
    const text = `今日单词数：10；发音达标：${pronouncePass}/10；默写正确：${dictCorrect}/10。`;
    summaryText.textContent = text;
    markCheckin(); showToast('英语打卡完成！');
  }

  // ==== 事件绑定 ====
  if(btnHome) btnHome.addEventListener('click',()=>location.href='index.html');
  if(btnBack) btnBack.addEventListener('click',()=>history.back());
  enterA.addEventListener('click',()=>{ state.currentGroup='A'; state.step='study'; state.idx=0; renderStudy(); });
  enterB.addEventListener('click',()=>{ state.currentGroup='B'; state.step='study'; state.idx=0; renderStudy(); });

  btnPlay.addEventListener('click',()=>{ const w=currentWord(); if(w) playTTS(w.en); });
   btnPlaySent.addEventListener('click',()=>{ const w=currentWord(); if(w && w.sent) playTTS(w.sent); });
   btnRec.addEventListener('click',()=>{ if(!state.recOn) startRecording(); else stopRecording(); });
   btnReplay.addEventListener('click',replay);
   btnNext.addEventListener('click',nextWord);

  flashPrev.addEventListener('click',()=>{ if(flashIdx>0){ flashIdx--; renderFlash(); } });
  flashNext.addEventListener('click',()=>{ const arr=state.groups[state.currentGroup]; if(flashIdx<arr.length-1){ flashIdx++; renderFlash(); } });
  flashDone.addEventListener('click',startDict);

  dictSubmit.addEventListener('click',submitDict);
  btnFinish.addEventListener('click',()=>location.href='index.html');

  // ==== 启动 ====
  loadDaily();
})();