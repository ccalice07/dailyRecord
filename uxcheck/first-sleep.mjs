export default {
  name: '第一次使用，記下昨晚的睡眠',
  maxActions: 10,
  async run({ user, step }) {
    await step('閱讀使用者條款後按「同意並開始」', async () => {
      await user.see('#terms');
      await user.click('#terms-ok');
    });
    await step('在第一次的引導裡選生理性別，目標先略過', async () => {
      await user.see('#intro');
      await user.click('#intro [data-isex="f"]');
      await user.click('#intro-next');
      await user.click('#intro-skip');
    });
    await step('從首頁進入睡眠', () => user.click('.tile.s'));
    await step('填上床和起床時間', async () => {
      await user.fill('#bed', '23:30');
      await user.fill('#wake', '07:00');
      await user.see('#duration', '7');
    });
    await step('回首頁看到睡眠時數', async () => {
      await user.click('#tabbar [data-go="home"]');
      await user.see('#h-sleep-big', '7');
    });
  },
};
