(function(){
  const state = KaiStore.loadState();
  KaiUI.updateUI(state);
  KaiUI.bindLevelUpClose();

  // 荣誉室按钮（占位）
  const honorBtn = document.getElementById('honor-room');
  honorBtn.addEventListener('click', () => {
    alert('荣誉室开发中：未来可查看奖杯与装扮，并使用金币购买已解锁的装扮。');
  });

  // 启动游戏
  KaiGame.createGame();
})();