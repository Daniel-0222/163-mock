### 描述

首页轮播组件的箭头按钮和圆点指示器使用了内联 `onclick` 调用全局函数（`carouselPrev()`、`carouselNext()`、`carouselGoTo()`），但这些全局函数并不存在。

### 复现步骤

1. 访问首页
2. 将鼠标移到轮播图上方
3. 点击左右箭头按钮或底部圆点

### 期望行为

点击箭头应切换到上一张/下一张图片，点击圆点应跳转到对应图片。

### 实际行为

点击箭头或圆点后无任何响应。因为 JavaScript 中轮播相关函数封装在一个 IIFE 内部（`initCarousels()`），没有暴露到全局作用域，而模板中的 `onclick="carouselPrev()"` 等调用的是全局函数。

### 补充信息

- main.js 内部的 `initCarousels()` 函数通过 DOM 查询绑定事件，但模板中的箭头按钮同时又使用了 `onclick` 内联属性，两者逻辑冲突
