export default {
  name: '沒有 AI 時記一餐，重新打開還在',
  maxActions: 6,
  async run({ page, user, step }) {
    await step('閱讀使用者條款後按「同意並開始」', async () => {
      await user.see('#terms');
      await user.click('#terms-ok');
    });
    await step('略過第一次的引導', () => user.click('#intro-skip'));
    await step('從首頁進入飲食', () => user.click('.tile.m'));
    await step('寫下吃了什麼並加入', async () => {
      await user.select('#m-type', '午餐');
      await user.fill('#m-food', '雞腿便當');
      await user.click('#m-add');
      await user.see('#meals', '雞腿便當');
    });
    await step('重新打開後餐點還在', async () => {
      await page.waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith('dailyRecord.day.') && localStorage[k].includes('雞腿便當')));
      await page.reload();
      await user.see('#meals', '雞腿便當');
    });
  },
};
