// 나라마다 다른 말. 새 나라를 더할 때 여기와 content/<나라>/, scripts/build-data.mjs 의 COUNTRIES 를 채운다.
// ask: [직원에게 보일 말, 뜻, 직원이 고를 답 묶음(answers 의 이름)]
// \u200b 는 줄을 바꿔도 되는 자리.
import { t } from './copy-ui.js';
export const COUNTRIES = {
  jp: {
    id: 'jp', name: '일본', home: '/', lang: 'ja', voice: 'ja-JP', stop: '。',
    tongue: '일본어', native: '日本語',
    point: '指でお答えください',
    answers: {
      have: [['あります', t('answer.yes')], ['ありません', t('answer.no')], ['ご案内します', t('answer.follow')]],
      where: [['ご案内\u200bします', t('answer.follow')], ['この近くです', t('answer.near')], ['取り扱って\u200bいません', t('answer.none')]],
      pick: [['こちらです', t('answer.this')], ['ご案内します', t('answer.follow')], ['わかりません', t('answer.unsure')]],
    },
    ask: {
      product: [['この商品は\u200bありますか？', t('ask.have'), 'have'], ['どこにありますか？', t('ask.where'), 'where'], ['似た商品はありますか？', t('ask.similar'), 'have']],
      // 브랜드 이름만 있을 때는 어떤 물건인지도 함께 묻는다.
      brand: (noun) => [[`このブランドの\u200b${noun}は\u200bありますか？`, t('ask.haveBrand'), 'have'], ['どこにありますか？', t('ask.where'), 'where'], ['おすすめはどれですか？', t('ask.recommend'), 'pick']],
    },
  },
  us: {
    id: 'us', name: '미국', home: '/us/', lang: 'en', voice: 'en-US', stop: '. ',
    tongue: '영어', native: 'English',
    point: 'Please tap your answer',
    answers: {
      have: [['Yes', t('answer.yes')], ['No', t('answer.no')], ['Follow me', t('answer.follow')]],
      where: [['Follow me', t('answer.follow')], ['It’s nearby', t('answer.near')], ['We don’t carry it', t('answer.none')]],
      pick: [['This one', t('answer.this')], ['Follow me', t('answer.follow')], ['I’m not sure', t('answer.unsure')]],
    },
    ask: {
      product: [['Do you have this?', t('ask.have'), 'have'], ['Where can I find this?', t('ask.where'), 'where'], ['Do you have anything similar?', t('ask.similar'), 'have']],
      brand: (noun) => [[`Do you have this brand of ${noun}?`, t('ask.haveBrand'), 'have'], ['Where can I find this?', t('ask.where'), 'where'], ['Which one do you recommend?', t('ask.recommend'), 'pick']],
    },
  },
};
export const OTHER = { jp: 'us', us: 'jp' };
