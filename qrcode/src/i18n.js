import i18n from "i18next";
import detector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import zhTW from "./locales/zh-TW.json";

i18n
   .use(detector)
   // 將 i18next 傳入 react-i18next 裡面
   .use(initReactI18next)
   // 實例化 initReactI18next
   .init({
      debug: false,
      // 語言檔直接打包進 JS，第一次渲染就有文字，不需等網路請求
      resources: {
         en: { translation: en },
         "zh-TW": { translation: zhTW },
      },
      // 當目前的語言檔找不到對應的字詞時，會用 fallbackLng (en) 作為預設語言
      fallbackLng: "en",
      // 預設語言
      lng: "en",
      interpolation: {
         // 是否要讓字詞 escaped 來防止 xss 攻擊，這裡因為 React.js 已經做了，就設成 false即可
         escapeValue: false,
      },
   });

export default i18n;
