---
title: "[프로그래머스 JS] Level 1. 음양 더하기"
slug: "프로그래머스-JS-Level-1-음양-더하기"
date: "2022-09-28T08:45:23.312Z"
updated: "2026-10-17T15:21:43.339Z"
category: "개발"
series: "Coding Test"
tags: ["JavaScript","알고리즘","코딩테스트","프로그래머스"]
thumbnail: null
source: "velog"
source_url: "https://velog.io/@buddle6091/프로그래머스-JS-Level-1.-음양-더하기"
source_id: "ddbecf67-e9c9-4a46-9d1e-44e283b36a5e"
---

>풀이과정은 항상 주석으로 남깁니다~
>> 출처 : https://school.programmers.co.kr/learn/courses/30/lessons/76501

#### ❓ 문제설명

![](/blog/img/47923340783a2226.png)

---

#### 문제
```javascript
function solution(absolutes, signs) {
    var answer = 123456789;
    return answer;
}
```
---
```
💡 reduce 함수와 삼항 연산자를 적절하게 사용하여 sign[i]가 참(+)이면 1을 반환, 거짓(-)이면 -1을 반환하여 곱하여 음양 나누기
```
---
#### ✨ 풀이 방법
```javascript
function solution(absolutes, signs) {
    var answer = 123456789;
    return absolutes.reduce((acc, cur, i) => acc + (cur * (signs[i] ? 1 : -1)), 0);
}
```
