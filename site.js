(async () => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  $('[data-year]')?.replaceChildren(String(new Date().getFullYear()));
  document.documentElement.classList.add('js');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Header hairline once scrolled
  const header = $('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  // Reveal on scroll
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .12 });
    reveals.forEach(el => io.observe(el));
  } else reveals.forEach(el => el.classList.add('is-in'));

  // Hero pointer parallax
  const visual = $('[data-parallax]');
  if (visual && !reduceMotion && matchMedia('(pointer: fine)').matches) {
    const layers = [...visual.querySelectorAll('[data-depth]')];
    let raf = 0, tx = 0, ty = 0, cx = 0, cy = 0;
    const tick = () => {
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      for (const l of layers) { const d = Number(l.dataset.depth); l.style.transform = `translate3d(${cx * d * 18}px, ${cy * d * 14}px, 0) rotateY(${cx * d * 4}deg) rotateX(${-cy * d * 4}deg)`; }
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > .001 ? requestAnimationFrame(tick) : 0;
    };
    addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  }

  const tabs = [...document.querySelectorAll('[data-preview]')];
  const AUTOPLAY_MS = 6000;
  const tabList = $('.preview-tabs');
  let timer = 0, userPicked = false;
  const selectPreview = selected => {
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
  };
  const schedule = () => {
    clearTimeout(timer);
    if (userPicked || reduceMotion || !tabList) return;
    tabList.style.setProperty('--autoplay', `${AUTOPLAY_MS}ms`);
    tabList.classList.add('autoplay');
    timer = setTimeout(() => { const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'); selectPreview(tabs[(i + 1) % tabs.length]); schedule(); }, AUTOPLAY_MS);
  };
  const stopAutoplay = () => { userPicked = true; clearTimeout(timer); tabList?.classList.remove('autoplay'); };
  if (tabList && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { if (e.isIntersecting) schedule(); else clearTimeout(timer); }, { threshold: .3 }).observe(tabList);
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => { stopAutoplay(); selectPreview(tab); });
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      stopAutoplay();
      selectPreview(tabs[next]);
      tabs[next].focus();
    });
  });
  // ---- 设备分流：同一条链接，安卓下载 APK、iPhone 走主屏网页版、电脑扫码 ----
  const ua = navigator.userAgent;
  const device = {
    ios: /iP(hone|od|ad)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    android: /Android/i.test(ua),
    // 微信 / QQ / 微博 / 小红书 / 抖音 / 钉钉 / 支付宝 等内置浏览器
    inApp: /MicroMessenger|QQ\/|MQQBrowser.*QQ|Weibo|xhsdiscover|XiaoHongShu|aweme|Bytedance|DingTalk|AlipayClient/i.test(ua),
  };
  device.mobile = device.ios || device.android || /Mobi/i.test(ua);
  device.desktop = !device.mobile;
  document.documentElement.dataset.device = device.ios ? 'ios' : device.android ? 'android' : 'desktop';
  if (device.inApp) document.documentElement.dataset.inappBrowser = 'true';

  const show = (selector, visible = true) => { const node = $(selector); if (node) node.hidden = !visible; };
  const note = text => { const node = $('[data-platform-note]'); if (!node) return; node.textContent = text; node.hidden = !text; };

  // 内置浏览器：APK 下载与添加到主屏幕都会失败，整屏引导去系统浏览器。
  const inAppGuide = $('[data-inapp]');
  const openInAppGuide = () => { if (inAppGuide) { inAppGuide.hidden = false; $('[data-inapp-close]')?.focus(); } };
  $('[data-inapp-close]')?.addEventListener('click', () => { inAppGuide.hidden = true; });

  // iPhone 引导弹层
  const installGuide = $('[data-install-guide]');
  const openInstallGuide = () => { if (!installGuide) return; installGuide.hidden = false; $('[data-install-close]')?.focus(); };
  const closeInstallGuide = () => { if (installGuide) installGuide.hidden = true; };
  $('[data-install-close]')?.addEventListener('click', closeInstallGuide);
  installGuide?.addEventListener('click', event => { if (event.target === installGuide) closeInstallGuide(); });
  addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    closeInstallGuide();
    if (inAppGuide) inAppGuide.hidden = true;
  });

  // iOS 已走网页版，不再展示「即将上线」或 App Store 占位。
  show('[data-ios-pending]', false);
  if (device.ios) {
    // App Store 上架前，iPhone 主按钮就是「添加到主屏幕」；Android 按钮不显示，避免误点下载 APK。
    show('[data-ios-install]');
    show('[data-ios-pending]', false);
    show('[data-android-pending]', false);
    $('[data-ios-install]')?.addEventListener('click', () => device.inApp ? openInAppGuide() : openInstallGuide());
    if (device.inApp) note('请在 Safari 中打开。');
  }

  // 电脑：按钮 hover / 聚焦时显示二维码，手机扫码直接打开本站。
  const qr = $('[data-qr]');
  if (device.desktop && qr) {
    const img = $('[data-qr-img]');
    img.src = './qr.svg';
    const actions = $('[data-actions]');
    const root = $('[data-download-root]');
    let pointerInside = false;
    const syncQR = () => {
      qr.classList.toggle('is-open', pointerInside || !!actions?.contains(document.activeElement));
    };
    // 整个稳定的下载区是 hover 命中区域，允许鼠标从按钮移动到二维码。
    root?.addEventListener('pointerenter', () => { pointerInside = true; syncQR(); });
    root?.addEventListener('pointerleave', () => { pointerInside = false; syncQR(); });
    actions?.addEventListener('focusin', syncQR);
    actions?.addEventListener('focusout', () => queueMicrotask(syncQR));
    qr.hidden = false;
    show('[data-webapp]');
  }

  // 首屏下载区露出时，头部那个「下载」只是 #download 的锚点跳转，会让人以为点了会下载。
  // 它只做淡出，不参与布局，隐藏时同步移出键盘焦点顺序。
  const navCta = $('.header-nav .nav-cta');
  if (navCta && $('[data-download-root]')) {
    const downloadRoot = $('[data-download-root]');
    const syncNavCta = visible => {
      navCta.classList.toggle('is-hidden', visible);
      if (visible) {
        navCta.setAttribute('tabindex', '-1');
        navCta.setAttribute('aria-hidden', 'true');
      } else {
        navCta.removeAttribute('tabindex');
        navCta.removeAttribute('aria-hidden');
      }
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        for (const entry of entries) syncNavCta(entry.isIntersecting);
      }, { threshold: 0 }).observe(downloadRoot);
    } else {
      // 老浏览器兜底：没有 IntersectionObserver 就按滚动位置判断。
      const onScroll = () => {
        const rect = downloadRoot.getBoundingClientRect();
        syncNavCta(rect.bottom > 64 && rect.top < window.innerHeight);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      onScroll();
    }
  }

  try {
    const response = await fetch('./api/releases', { credentials: 'omit', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error();
    const release = await response.json();
    if ($('[data-status]')) {
      $('[data-status]').textContent = device.ios || release.android.available ? '' : 'Android 版本暂未发布';
      if (release.android.available && !device.ios) {
        const link = $('[data-android]'); link.href = release.android.url; link.hidden = false; link.setAttribute('download', '');
        if (release.android.channel === 'test') $('[data-android-label]').textContent = '下载 Android 测试版';
        $('[data-android-pending]').hidden = true;
        // 内置浏览器里点下载会被拦截或下到奇怪的地方，先引导去系统浏览器。
        if (device.inApp) {
          link.addEventListener('click', event => { event.preventDefault(); openInAppGuide(); });
          note('请在系统浏览器中下载。');
        }
        const published = new Date(release.android.publishedAt);
        const date = Number.isNaN(published.getTime()) ? '待确认' : new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(published);
        const details = [['版本', release.android.version], ['大小', `${(release.android.sizeBytes / 1024 / 1024).toFixed(1)} MB`], ['系统', 'Android 7.0 及以上'], ['更新日期', date]];
        $('[data-release]').replaceChildren(...details.map(([name, value]) => { const item = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = name; dd.textContent = value; item.append(dt, dd); return item; }));
        $('[data-checksum]').textContent = `SHA-256: ${release.android.sha256}`; $('[data-checksum]').hidden = false;
        $('[data-test-warning]').hidden = release.android.channel !== 'test';
      }
      if (release.ios.available) { $('[data-ios]').href = release.ios.appStoreUrl; $('[data-ios]').hidden = false; $('[data-ios-pending]').hidden = true; }
    }
    const filing = $('[data-filing]');
    if (filing) {
      const { website, app, publicSecurity } = release.site.filing;
      const link = (text, href) => { const a = document.createElement('a'); a.textContent = text; a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
      const items = [];
      if (website) items.push(link(website, 'https://beian.miit.gov.cn/'));
      if (app) items.push(link(app, 'https://beian.miit.gov.cn/'));
      if (publicSecurity) { const code = publicSecurity.match(/\d{10,}/)?.[0]; items.push(code ? link(publicSecurity, `https://beian.mps.gov.cn/#/query/webSearch?code=${code}`) : document.createTextNode(publicSecurity)); }
      filing.replaceChildren(...items.flatMap((node, i) => i ? [document.createTextNode(' · '), node] : [node]));
    }
    document.querySelectorAll('[data-operator]').forEach(node => { node.textContent = release.site.operator.name || '正式运营者资料待完善'; });
    document.querySelectorAll('[data-contact]').forEach(node => {
      if (release.site.operator.email) { node.textContent = release.site.operator.email; node.href = `mailto:${release.site.operator.email}`; }
      else { node.textContent = '联系邮箱待完善，当前版本仅用于内部测试'; node.removeAttribute('href'); }
    });
  } catch {
    if ($('[data-status]')) $('[data-status]').textContent = '版本信息暂不可用，请稍后重试';
    if ($('[data-error]')) { $('[data-error]').textContent = '暂时无法获取下载信息，请刷新页面重试，或通过联系与支持反馈。'; $('[data-error]').hidden = false; }
    if ($('[data-android-pending]')) $('[data-android-pending] span').textContent = '下载暂不可用';
  }
})();
