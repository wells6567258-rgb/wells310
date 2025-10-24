(function(){
  const WIDTH = 960;
  const HEIGHT = 540;

  class WorldScene extends Phaser.Scene {
    constructor(){ super('WorldScene'); }

    preload(){
      // 无外部素材，使用图形绘制占位
    }

    create(){
      const centerX = WIDTH/2, centerY = HEIGHT/2;

      // 背景：知识大陆
      const bg = this.add.graphics();
      bg.fillStyle(0xeaf3ff, 1);
      bg.fillRoundedRect(0, 0, WIDTH, HEIGHT, 16);

      // 区域位置
      const regions = [
        { key: '24点游戏区', label: '智慧平原', x: centerX-260, y: centerY-120, color: 0xbde4ff },
        { key: '数学区', label: '逻辑山脉', x: centerX+220, y: centerY-130, color: 0xdbeafe },
        { key: '语文区', label: '诗词森林', x: centerX-240, y: centerY+120, color: 0xc7f0d8 },
        { key: '英语区', label: '字母海洋', x: centerX+230, y: centerY+130, color: 0xffedd5 },
      ];

      this.portals = [];
      regions.forEach(r => {
        const g = this.add.graphics();
        g.fillStyle(r.color, 1);
        g.fillRoundedRect(r.x-80, r.y-40, 160, 80, 12);
        const text = this.add.text(r.x, r.y, `${r.label}\n→ ${r.key}`, { fontSize: '16px', color: '#1f2d3d', align: 'center' }).setOrigin(0.5);
        const zone = this.add.zone(r.x, r.y, 160, 80).setOrigin(0.5).setInteractive({ useHandCursor: true });
        zone.on('pointerover', () => { text.setStyle({ color: '#2563eb' }); });
        zone.on('pointerout',  () => { text.setStyle({ color: '#1f2d3d' }); });
        zone.on('pointerdown', () => this.moveKaiTo(r.x, r.y, r.key));
        this.portals.push({ x: r.x, y: r.y, key: r.key });
      });

      // 主角小凯
      this.kai = this.add.container(centerX, centerY);
      const body = this.add.graphics();
      body.fillStyle(0x91caff, 1).fillCircle(0, 0, 22);
      const face = this.add.text(0, -6, '•  •', { fontSize: '16px', color: '#1f2d3d' }).setOrigin(0.5);
      const mouth = this.add.text(0, 6, '︶', { fontSize: '14px', color: '#1f2d3d' }).setOrigin(0.5);
      this.kai.add([body, face, mouth]);

      // 待机轻微呼吸动画
      this.tweens.add({ targets: this.kai, y: '+=3', duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

      // 提示
      this.add.text(16, 12, '点击地图上的区域入口开始冒险！', { fontSize: '14px', color: '#334155' });
    }

    moveKaiTo(x, y, zoneKey){
      // 行走动画：平滑移动到目标
      this.tweens.add({
        targets: this.kai,
        x, y,
        duration: 600,
        ease: 'Sine.easeInOut',
        onComplete: () => this.onReachPortal(zoneKey)
      });
    }

    onReachPortal(zoneKey){
      // 简单奖励：模拟进入关卡获得奖励（后续替换为真实关卡）
      const state = window.KaiStore.loadState();
      const leveled = window.KaiStore.addReward(state, { xp: 20, coins: 5, stars: 1, obedient: 2 });
      window.KaiUI.updateUI(state);
      window.KaiUI.animateCurrencyGain('coins');
      window.KaiUI.animateCurrencyGain('stars');
      if(leveled){ window.KaiUI.animateLevelUp(state); }

      // 区域内反馈动画
      const flash = this.add.graphics();
      flash.fillStyle(0xfff7, 1).fillCircle(this.kai.x, this.kai.y, 40);
      this.tweens.add({ targets: flash, alpha: 0, duration: 500, onComplete: () => flash.destroy() });

      // 区域文案提示
      const tip = this.add.text(this.kai.x, this.kai.y - 50, `${zoneKey} - 前往挑战！`, { fontSize: '14px', color: '#0f172a', backgroundColor: '#ffffffcc' })
        .setOrigin(0.5);
      this.tweens.add({ targets: tip, alpha: 0, y: tip.y - 20, duration: 1000, onComplete: () => tip.destroy() });

      // 入口跳转
      if(zoneKey === '24点游戏区'){
        window.location.href = '24.html';
      } else if(zoneKey === '数学区'){
        window.location.href = 'math.html';
      }
    }
  }

  function createGame(){
    return new Phaser.Game({
      type: Phaser.AUTO,
      width: WIDTH,
      height: HEIGHT,
      parent: 'game-container',
      backgroundColor: '#ffffff',
      scene: [WorldScene]
    });
  }

  window.KaiGame = { createGame };
})();