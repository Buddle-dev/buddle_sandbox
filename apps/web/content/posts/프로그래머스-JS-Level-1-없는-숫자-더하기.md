---
title: "[프로그래머스 JS] Level 1. 없는 숫자 더하기"
slug: "프로그래머스-JS-Level-1-없는-숫자-더하기"
date: "2022-09-28T07:33:50.081Z"
updated: "2026-10-17T15:21:37.370Z"
category: "개발"
series: "Coding Test"
tags: ["JavaScript","알고리즘","코딩테스트","프로그래머스"]
thumbnail: null
source: "velog"
source_url: "https://velog.io/@buddle6091/프로그래머스-JS-Level-1.-없는-숫자-더하기"
source_id: "eb787ac1-1b85-41d5-9696-5eed02940007"
---

>풀이과정은 항상 주석으로 남깁니다~
>> 출처 : https://school.programmers.co.kr/learn/courses/30/lessons/86051

#### ❓ 문제설명

![](/blog/img/47923340783a2226.png)

---

#### 문제
```javascript
function solution(numbers) {
    var answer = -1;
    return answer;
}
```
---
```
💡 0 ~ 9 까지 모든 수의 함은 45이다. 결국 답을 구하려면 45 에서 numbers의 변수들의 합을 뺀 것이 문제가 바란 값이다.
```
---
#### ✨ 풀이 방법
```javascript
function solution(numbers) {
  	let arrayAdd = 0;
  	
  	numbers.map(x => {
     	arrayAdd += x;
    });
  return (45 - arrayAdd);
}
```
