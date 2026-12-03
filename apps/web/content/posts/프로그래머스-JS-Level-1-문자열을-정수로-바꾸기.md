---
title: "[프로그래머스 JS] Level 1. 문자열을 정수로 바꾸기"
slug: "프로그래머스-JS-Level-1-문자열을-정수로-바꾸기"
date: "2022-09-28T06:59:50.201Z"
updated: "2026-06-09T02:31:15.866Z"
category: "개발"
series: null
tags: ["JavaScript","알고리즘","코딩테스트","프로그래머스"]
thumbnail: null
source: "velog"
source_url: "https://velog.io/@buddle6091/프로그래머스-JS-Level-1.-문자열을-정수로-바꾸기"
source_id: "6b2f480c-1f11-458b-a82d-f4211bc92730"
---

>풀이과정은 항상 주석으로 남깁니다~
>> 출처 : https://school.programmers.co.kr/learn/courses/30/lessons/12903

#### ❓ 문제설명

![](/blog/img/8b5951f548dc12be.png)

---

#### 문제
```javascript
function solution(s) {
    var answer = +s;
 
    return answer;
}
```
---
```
💡 이 문제 같은 경우는 많이 간단하다. 받은 s라는 문자열을 숫자로 변환하는 Number()나
parseInt(), 그리고 정수로 변환이 가능한 문자열에 부호나 간단한 연산등을 넣어 정수로 
변환이 가능하다.
```
---
#### ✨ 풀이 방법
```javascript
function solution(s) {
  return +s;
}
```
