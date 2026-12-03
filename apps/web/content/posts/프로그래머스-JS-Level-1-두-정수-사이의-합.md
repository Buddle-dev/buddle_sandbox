---
title: "[프로그래머스 JS] Level 1. 두 정수 사이의 합"
slug: "프로그래머스-JS-Level-1-두-정수-사이의-합"
date: "2022-09-28T06:39:57.921Z"
updated: "2026-10-17T15:21:21.624Z"
category: "개발"
series: "Coding Test"
tags: ["JavaScript","알고리즘","코딩테스트","프로그래머스"]
thumbnail: null
source: "velog"
source_url: "https://velog.io/@buddle6091/프로그래머스-JS-Level-1.-두-정수-사이의-합"
source_id: "2b436588-9a22-4e6b-81da-070090cc4ab4"
---

>풀이과정은 항상 주석으로 남깁니다~
>> 출처 : https://school.programmers.co.kr/learn/courses/30/lessons/12912

#### ❓ 문제설명

![](/blog/img/111d8540aee7107f.png)

---

#### 문제
```javascript
function solution(a, b) {
    var answer = 0;
    return answer;
}
```
---
```
💡 예전에 많이 봤던 1 에서 100까지의 수의 합은 무엇인지 확인하는 내용과 같은 문제이다. 여기서 1 ~ 100까지의 합계는 (1 + 100) * (100 - 1 + 1) / 2
```
---
#### ✨ 풀이 방법
```javascript
function solution(a, b) {
  // a, b 중에 뭐가 큰 수 인지 모르니 절대값으로 정수로 환원
    return (a + b) * (Math.abs(a - b) + 1) / 2;
}
```
