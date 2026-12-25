export default {
  name: '第一次使用，記下昨晚的睡眠',
  maxActions: 7,
  async run({ user, step }) {
    await step('回答生理性別', async () => {
      await user.see('#sex-ask');
      await user.click('#sex-ask [data-sex="f"]');
    });
    await step('從首頁進入睡眠', () => user.click('.tile.s'));
    await step('填上床和起床時間', async () => {
      await user.fill('#bed', '23:30');
      await user.fill('#wake', '07:00');
      await user.see('#duration', '7');
    });
    await step('回首頁看到睡眠時數', async () => {
      await user.click('#menubtn');
      await user.click('#menu [data-go="home"]');
      await user.see('#h-sleep-big', '7');
    });
  },
};
