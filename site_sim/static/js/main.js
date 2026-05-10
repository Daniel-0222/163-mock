/* ============================================================
   163.com (NetEase) Mock – Main JavaScript
   ============================================================ */

(function () {
  "use strict";

  /* ----------------------------------------------------------
     UTILITY HELPERS
     ---------------------------------------------------------- */

  /**
   * Shorthand querySelector / querySelectorAll
   */
  function $(selector, ctx) {
    return (ctx || document).querySelector(selector);
  }
  function $$(selector, ctx) {
    return Array.from((ctx || document).querySelectorAll(selector));
  }

  /**
   * Show a brief toast message (auto-hides after `duration` ms).
   */
  function showToast(message, duration) {
    duration = duration || 2000;
    var existing = $(".toast");
    if (existing) existing.remove();

    var el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    document.body.appendChild(el);

    // Trigger reflow then add .show
    void el.offsetWidth;
    el.classList.add("show");

    setTimeout(function () {
      el.classList.remove("show");
      setTimeout(function () {
        el.remove();
      }, 350);
    }, duration);
  }

  /**
   * Simple AJAX helper (returns a Promise-like interface for older browsers).
   */
  function ajax(opts) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open(opts.method || "GET", opts.url, true);
      if (opts.contentType) {
        xhr.setRequestHeader("Content-Type", opts.contentType);
      }
      // Accept JSON by default
      xhr.setRequestHeader("Accept", "application/json");

      // Send CSRF token if present (Django / Flask pattern)
      var csrfMeta = $('meta[name="csrf-token"]');
      if (csrfMeta) {
        xhr.setRequestHeader("X-CSRFToken", csrfMeta.getAttribute("content"));
      }

      xhr.onload = function () {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch (e) {
            resolve(xhr.responseText);
          }
        } else {
          reject({ status: xhr.status, text: xhr.responseText });
        }
      };
      xhr.onerror = function () {
        reject({ status: 0, text: "Network error" });
      };
      xhr.send(opts.body || null);
    });
  }

  /* ----------------------------------------------------------
     1. IMAGE CAROUSEL – auto-rotation with dot indicators
     ---------------------------------------------------------- */

  function initCarousels() {
    $$(".carousel").forEach(function (carousel) {
      var items = $$(".carousel-item", carousel);
      var dots  = $$(".carousel-dot", carousel);
      var prevBtn = $(".carousel-arrow.prev", carousel);
      var nextBtn = $(".carousel-arrow.next", carousel);
      var currentIndex = 0;
      var intervalId = null;
      var INTERVAL_MS = 4000;

      if (items.length === 0) return;

      function goTo(idx) {
        // Wrap around
        if (idx < 0) idx = items.length - 1;
        if (idx >= items.length) idx = 0;

        items[currentIndex].classList.remove("active");
        if (dots[currentIndex]) dots[currentIndex].classList.remove("active");

        currentIndex = idx;

        items[currentIndex].classList.add("active");
        if (dots[currentIndex]) dots[currentIndex].classList.add("active");
      }

      function next() { goTo(currentIndex + 1); }
      function prev() { goTo(currentIndex - 1); }

      function startAuto() {
        stopAuto();
        intervalId = setInterval(next, INTERVAL_MS);
      }

      function stopAuto() {
        if (intervalId) { clearInterval(intervalId); intervalId = null; }
      }

      // Dot clicks
      dots.forEach(function (dot, i) {
        dot.addEventListener("click", function () {
          goTo(i);
          startAuto();          // reset timer after manual interaction
        });
      });

      // Arrow clicks
      if (prevBtn) {
        prevBtn.addEventListener("click", function () { prev(); startAuto(); });
      }
      if (nextBtn) {
        nextBtn.addEventListener("click", function () { next(); startAuto(); });
      }

      // Pause on hover
      carousel.addEventListener("mouseenter", stopAuto);
      carousel.addEventListener("mouseleave", startAuto);

      // Kick off
      goTo(0);
      startAuto();
    });
  }

  /* ----------------------------------------------------------
     2. COMMENT LOADING & SUBMISSION (AJAX)
     ---------------------------------------------------------- */

  function initComments() {
    var section = $(".comment-section");
    if (!section) return;

    var articleId = section.dataset.articleId;
    if (!articleId) return;

    var commentList  = $(".comment-list", section);
    var commentCount = $(".comment-count", section);
    var form         = $(".comment-form", section);
    var textarea     = form ? $("textarea", form) : null;
    var submitBtn    = form ? $(".btn-submit", form) : null;
    var charCount    = form ? $(".char-count", form) : null;

    // -- Load existing comments -----------------------------------
    function loadComments() {
      ajax({ url: "/api/comments/" + articleId })
        .then(function (data) {
          var comments = data.comments || data || [];
          renderComments(comments);
          if (commentCount) {
            commentCount.textContent = "(" + comments.length + ")";
          }
        })
        .catch(function () {
          if (commentList) {
            commentList.innerHTML = '<li class="comments-empty">评论加载失败，请稍后重试</li>';
          }
        });
    }

    function renderComments(comments) {
      if (!commentList) return;
      if (!comments.length) {
        commentList.innerHTML = '<li class="comments-empty">暂无评论，快来抢沙发！</li>';
        return;
      }

      commentList.innerHTML = comments.map(function (c) {
        var avatarContent = c.avatar
          ? '<img src="' + c.avatar + '" alt="">'
          : (c.username || "匿").charAt(0);
        var quoted = "";
        if (c.quoted) {
          quoted =
            '<div class="comment-quoted">' +
            '<span class="quoted-user">' + escapeHtml(c.quoted.username || "") + "：</span>" +
            escapeHtml(c.quoted.text || "") +
            "</div>";
        }
        return (
          '<li class="comment-item" data-id="' + c.id + '">' +
          '  <div class="comment-user">' +
          '    <div class="comment-avatar">' + avatarContent + "</div>" +
          '    <span class="comment-name">' + escapeHtml(c.username || "网易网友") + "</span>" +
          '    <span class="comment-time">' + (c.created_at || "") + "</span>" +
          "  </div>" +
          quoted +
          '  <div class="comment-text">' + escapeHtml(c.text || c.content || "") + "</div>" +
          '  <div class="comment-actions">' +
          '    <a href="javascript:;" class="like-btn">👍 <span class="like-count">' + (c.likes || 0) + "</span></a>" +
          '    <a href="javascript:;" class="reply-btn">回复</a>' +
          "  </div>" +
          "</li>"
        );
      }).join("");
    }

    // -- Submit a new comment -------------------------------------
    if (form && textarea && submitBtn) {
      // Character counter
      var MAX_CHARS = 500;
      textarea.addEventListener("input", function () {
        var len = textarea.value.length;
        if (charCount) charCount.textContent = len + "/" + MAX_CHARS;
        submitBtn.disabled = len === 0 || len > MAX_CHARS;
      });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var text = textarea.value.trim();
        if (!text) return;

        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner"></span>提交中';

        ajax({
          method: "POST",
          url: "/api/comments/" + articleId,
          contentType: "application/json",
          body: JSON.stringify({ content: text }),
        })
          .then(function () {
            textarea.value = "";
            if (charCount) charCount.textContent = "0/" + MAX_CHARS;
            showToast("评论发表成功");
            loadComments();
          })
          .catch(function (err) {
            var msg = "评论失败，请重试";
            try { msg = JSON.parse(err.text).error || msg; } catch (_) {}
            showToast(msg);
          })
          .finally(function () {
            submitBtn.disabled = false;
            submitBtn.textContent = "发表评论";
          });
      });
    }

    // -- Delegated like / reply buttons ---------------------------
    if (commentList) {
      commentList.addEventListener("click", function (e) {
        var likeBtn = e.target.closest(".like-btn");
        if (likeBtn) {
          var commentId = likeBtn.closest(".comment-item").dataset.id;
          ajax({
            method: "POST",
            url: "/api/comments/" + articleId + "/like/" + commentId,
          }).then(function (data) {
            var span = likeBtn.querySelector(".like-count");
            if (span && data && data.likes !== undefined) {
              span.textContent = data.likes;
            }
          }).catch(function () {
            showToast("操作失败");
          });
          return;
        }

        var replyBtn = e.target.closest(".reply-btn");
        if (replyBtn && textarea) {
          var name = $(".comment-name", replyBtn.closest(".comment-item"));
          textarea.focus();
          textarea.value = "回复 " + (name ? name.textContent : "") + "：";
        }
      });
    }

    // Initial load
    loadComments();
  }

  /* ----------------------------------------------------------
     3. SEARCH FORM SUBMISSION
     ---------------------------------------------------------- */

  function initSearch() {
    // Header search
    $$(".header-search, .search-bar-big").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = $('input[type="text"]', form);
        var q = input ? input.value.trim() : "";
        if (q) {
          window.location.href = "/search?q=" + encodeURIComponent(q);
        }
      });
    });
  }

  /* ----------------------------------------------------------
     4. TAB SWITCHING (section page subcategories)
     ---------------------------------------------------------- */

  function initTabs() {
    $$(".tab-bar").forEach(function (bar) {
      var tabs = $$(".tab-item", bar);
      var targetContainer = bar.dataset.target
        ? $(bar.dataset.target)
        : bar.nextElementSibling;

      tabs.forEach(function (tab) {
        tab.addEventListener("click", function () {
          // Update active tab
          tabs.forEach(function (t) { t.classList.remove("active"); });
          tab.classList.add("active");

          var category = tab.dataset.category || tab.textContent.trim();

          // If there is a target container with [data-category] children, toggle them
          if (targetContainer) {
            $$("[data-category]", targetContainer).forEach(function (panel) {
              if (panel.dataset.category === category || category === "全部") {
                panel.style.display = "";
              } else {
                panel.style.display = "none";
              }
            });
          }

          // Alternatively, navigate (for server-rendered pages)
          if (tab.dataset.href) {
            window.location.href = tab.dataset.href;
          }
        });
      });
    });
  }

  /* ----------------------------------------------------------
     5. BACK TO TOP (smooth scroll)
     ---------------------------------------------------------- */

  function initBackToTop() {
    var btn = $(".back-to-top");
    if (!btn) return;

    // Show / hide based on scroll position
    function toggleVisibility() {
      if (window.pageYOffset > 400) {
        btn.classList.add("visible");
      } else {
        btn.classList.remove("visible");
      }
    }

    window.addEventListener("scroll", toggleVisibility, { passive: true });
    toggleVisibility();

    btn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ----------------------------------------------------------
     6. LOAD MORE (news feed pagination)
     ---------------------------------------------------------- */

  function initLoadMore() {
    var btn = $(".load-more button, .load-more a.load-more-btn");
    if (!btn) return;

    var feedContainer = $(".news-feed");
    if (!feedContainer) return;

    var page = 1;
    var loading = false;

    btn.addEventListener("click", function (e) {
      e.preventDefault();
      if (loading) return;

      loading = true;
      btn.classList.add("loading");
      var originalText = btn.textContent;
      btn.innerHTML = '<span class="spinner"></span>加载中...';

      page++;

      // Determine the API URL – allow data attribute override
      var baseUrl = btn.dataset.url || "/api/news";
      var sep = baseUrl.indexOf("?") === -1 ? "?" : "&";
      var url = baseUrl + sep + "page=" + page;

      ajax({ url: url })
        .then(function (data) {
          var articles = data.articles || data.items || data || [];

          if (articles.length === 0) {
            btn.textContent = "没有更多了";
            btn.disabled = true;
            btn.style.pointerEvents = "none";
            return;
          }

          articles.forEach(function (article) {
            var card = buildNewsCard(article);
            feedContainer.insertAdjacentHTML("beforeend", card);
          });

          // If server signals no more pages
          if (data.has_next === false) {
            btn.textContent = "没有更多了";
            btn.disabled = true;
            btn.style.pointerEvents = "none";
          } else {
            btn.textContent = originalText;
          }
        })
        .catch(function () {
          showToast("加载失败，请重试");
          page--;
          btn.textContent = originalText;
        })
        .finally(function () {
          loading = false;
          btn.classList.remove("loading");
        });
    });
  }

  /**
   * Build a news-card HTML string from a JSON article object.
   */
  function buildNewsCard(article) {
    var thumb = "";
    if (article.image || article.thumbnail) {
      thumb =
        '<div class="news-thumb">' +
        '  <a href="' + (article.url || "#") + '">' +
        '    <img src="' + (article.image || article.thumbnail) + '" alt="">' +
        "  </a>" +
        "</div>";
    }

    var commentsHtml = "";
    if (article.comment_count !== undefined) {
      commentsHtml =
        '<a class="comments" href="' +
        (article.url || "#") +
        '#comments">' +
        article.comment_count +
        " 跟贴</a>";
    }

    return (
      '<div class="news-card fade-in' + (thumb ? "" : " text-only") + '">' +
      thumb +
      '  <div class="news-info">' +
      "    <h3><a href=\"" + (article.url || "#") + '">' + escapeHtml(article.title || "") + "</a></h3>" +
      '    <p class="news-summary">' + escapeHtml(article.summary || article.description || "") + "</p>" +
      '    <div class="news-meta">' +
      '      <span class="source">' + escapeHtml(article.source || "") + "</span>" +
      "      <span>" + (article.time || article.published_at || "") + "</span>" +
      commentsHtml +
      "    </div>" +
      "  </div>" +
      "</div>"
    );
  }

  /* ----------------------------------------------------------
     HELPERS
     ---------------------------------------------------------- */

  function escapeHtml(str) {
    if (!str) return "";
    var div = document.createElement("div");
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  /* ----------------------------------------------------------
     INIT ON DOM READY
     ---------------------------------------------------------- */

  function init() {
    initCarousels();
    initComments();
    initSearch();
    initTabs();
    initBackToTop();
    initLoadMore();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
