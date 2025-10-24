(function(){
  function updateUI(state){
    const levelEl = document.getElementById('level');
    const xpTextEl = document.getElementById('xp-text');
    const xpFillEl = document.getElementById('xp-fill');
    const obedientEl = document.getElementById('obedient');
    const starsEl = document.getElementById('stars');
    const coinsEl = document.getElementById('coins');

    levelEl.textContent = `Lv.${state.level}`;
    xpTextEl.textContent = `${state.xp} / ${state.xpToNext}`;
    xpFillEl.style.width = `${Math.min(100, Math.round((state.xp / state.xpToNext) * 100))}%`;
    obedientEl.textContent = state.obedient;
    starsEl.textContent = state.stars;
    coinsEl.textContent = state.coins;
  }

  function animateLevelUp(state){
    const modal = document.getElementById('levelup-modal');
    const text = document.getElementById('levelup-text');
    text.textContent = `小凯升到 Lv.${state.level}！`;
    modal.classList.remove('hidden');
  }

  function bindLevelUpClose(){
    const btn = document.getElementById('close-levelup');
    if(btn){
      btn.addEventListener('click', () => {
        const modal = document.getElementById('levelup-modal');
        modal.classList.add('hidden');
      });
    }
  }

  function animateCurrencyGain(type){
    const el = document.getElementById(type);
    if(!el) return;
    el.classList.remove('fly-in');
    void el.offsetWidth; // reflow to restart animation
    el.classList.add('fly-in');
  }

  window.KaiUI = {
    updateUI,
    animateLevelUp,
    bindLevelUpClose,
    animateCurrencyGain
  };
})();