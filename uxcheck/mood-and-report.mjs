export default {
  name: '記喝水和心情，再看週報',
  maxActions: 10,
  async run({ user, step }) {
    await step('閱讀使用者條款後按「同意並開始」', async () => {
      await user.see('#terms');
      await user.click('#terms-ok');
    });
    await step('略過第一次的引導', () => user.click('#intro-skip'));
    await step('記一杯水', async () => {
      await user.click('.tile.m');
      await user.click('#w-plus');
      await user.see('#water', '1');
    });
    await step('記今天的心情', async () => {
      await user.click('#menubtn');
      await user.click('#menu [data-go="body"]');
      await user.click('#mood button >> nth=3');
    });
    await step('打開週報', async () => {
      await user.click('#tabbar [data-go="hist"]');
      await user.see('#report-card');
      await user.see('#rp-table', '喝水');
    });
  },
};
