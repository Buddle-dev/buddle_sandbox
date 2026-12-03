---
title: "[프로그래머스 JS] Level 1. 짝수와 홀수"
slug: "프로그래머스-Level-1"
date: "2022-09-28T03:02:48.220Z"
updated: "2026-11-06T10:57:53.355Z"
category: "개발"
series: "Coding Test"
tags: ["JavaScript","알고리즘","코딩테스트","프로그래머스"]
thumbnail: null
source: "velog"
source_url: "https://velog.io/@buddle6091/프로그래머스-Level-1"
source_id: "0b602517-6941-4668-87b1-6a3d970d7928"
---

>풀이과정은 항상 주석으로 남깁니다~
>> 출처 : https://school.programmers.co.kr/learn/courses/30/lessons/12937

#### ❓ 문제설명

![](/blog/img/b3648977b2d8d632.png)

---

#### 문제
```javascript
function solution(num) {
    var answer = '';
    return answer;
}
```
---
```
💡 num 을 2로 나눴을 때 나머지가 0 이면, 짝수 아니면 홀수
```
---
#### ✨ 풀이 방법
```javascript
function solution(num) {
    var answer = '';
  // 조건문을 써서 요건에 따른 리턴값을 다르게 지정할 수 있다. 여기서 if 대신 삼항 연산자를 사용
 // num 을 2로 나눈 나머지가 0일때 와 아닐 때의 리턴 값을 다르게 지정
    answer = (num % 2 == 0) ? 'Even' : 'Odd'
    return answer;
}
```
