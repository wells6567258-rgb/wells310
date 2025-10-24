(function(){
  const KEY = 'kai_learning_log_state_v1';

  const defaultState = {
    level: 1,
    xp: 0,
    xpToNext: 100,
    obedient: 0, // “乖”值
    stars: 0,
    coins: 0,
    streak: 0,
    unlockedCosmetics: [],
    avatar: { outfit: 'default' }
  };

  function loadState(){
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : { ...defaultState };
    } catch(e){
      console.warn('Load state failed:', e);
      return { ...defaultState };
    }
  }

  function saveState(state){
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch(e){
      console.warn('Save state failed:', e);
    }
  }

  function addReward(state, reward){
    const { xp=0, coins=0, stars=0, obedient=0 } = reward || {};
    state.xp += xp;
    state.coins += coins;
    state.stars += stars;
    state.obedient += obedient;

    const leveled = maybeLevelUp(state);
    saveState(state);
    return leveled; // true if level up happened
  }

  function maybeLevelUp(state){
    let leveled = false;
    while(state.xp >= state.xpToNext){
      state.xp -= state.xpToNext;
      state.level += 1;
      // 简单的成长曲线：下级需要的经验提升 25%
      state.xpToNext = Math.round(state.xpToNext * 1.25);
      leveled = true;
      // 解锁装扮占位（示例：每5级解锁一件）
      if(state.level % 5 === 0){
        state.unlockedCosmetics.push(`cosmetic_lv${state.level}`);
      }
    }
    return leveled;
  }

  window.KaiStore = {
    loadState,
    saveState,
    addReward,
    maybeLevelUp,
    defaultState
  };
})();