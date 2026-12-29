import type { Language } from './types';

export const LEGAL_DISCLAIMER_TITLE_EN = 'Legal & Trademark Disclaimer';
export const LEGAL_DISCLAIMER_TITLE_BN = 'আইনি ও ট্রেডমার্ক দাবিত্যাগ';

export const LEGAL_DISCLAIMER_BODY_EN =
  'bKash, Nagad, and Rocket are registered trademarks of their respective owners. SME Finance Copilot is an independent financial analytics tool and is not officially affiliated with or endorsed by these providers. Financial outputs are informational only and not certified accounting or legal advice. Preset profiles (e.g., Shobuj Mart) represent simulated demo data.';

export const LEGAL_DISCLAIMER_BODY_BN =
  'বিকাশ (bKash), নগদ (Nagad) এবং রকেট (Rocket) তাদের নিজ নিজ স্বত্বাধিকারীর নিবন্ধিত ট্রেডমার্ক। এসএমই ফাইন্যান্স কো-পাইলট (SME Finance Copilot) একটি স্বতন্ত্র আর্থিক বিশ্লেষণমূলক টুল এবং এটি উল্লিখিত সেবাদানকারী প্রতিষ্ঠানগুলোর সাথে আনুষ্ঠানিকভাবে সংশ্লিষ্ট বা অনুমোদিত নয়। আর্থিক বিশ্লেষণ ও ফলাফল কেবল তথ্যগত উদ্দেশ্যে প্রদত্ত এবং এটি কোনো সার্টিফাইড হিসাবরক্ষণ বা আইনি পরামর্শ নয়। প্রিসেট প্রোফাইলগুলো (যেমন: সবুজ মার্ট) নকল বা ডেমো ডেটা হিসেবে উপস্থাপিত।';

export const LEGAL_DISCLAIMER_EN = `${LEGAL_DISCLAIMER_TITLE_EN}: ${LEGAL_DISCLAIMER_BODY_EN}`;
export const LEGAL_DISCLAIMER_BN = `${LEGAL_DISCLAIMER_TITLE_BN}: ${LEGAL_DISCLAIMER_BODY_BN}`;

export function getLegalDisclaimerText(language: Language): string {
  return language === 'bn' ? LEGAL_DISCLAIMER_BN : LEGAL_DISCLAIMER_EN;
}

export function getLegalDisclaimerTitle(language: Language): string {
  return language === 'bn' ? LEGAL_DISCLAIMER_TITLE_BN : LEGAL_DISCLAIMER_TITLE_EN;
}
