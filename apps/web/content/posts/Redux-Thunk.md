---
title: "📆 22.10.16 - Redux Thunk"
slug: "Redux-Thunk"
date: "2022-10-15T15:40:22.987Z"
updated: "2026-11-02T12:12:16.521Z"
category: "개발"
series: "TIL"
tags: ["React","TIL","axios","redux","redux-toolkit","thunk"]
thumbnail: "/blog/img/e57525964afc5cf1.jpg"
source: "velog"
source_url: "https://velog.io/@buddle6091/16"
source_id: "44e3c2b6-e644-486e-817e-69a486da0b1a"
---

2. redux-logger -> redux flow를 볼 수 있음
  
  npm i redux-logger
      
      <configStore.js>
middleware: (getDefaultMiddleware) =>
getDefaultMiddleware({ serializableCheck: false }).concat(logger),
