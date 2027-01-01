(function (w) {
  w.dataLayer = w.dataLayer || [];
  if (typeof w.gtag !== 'function') {
    w.gtag = function gtag() {
      w.dataLayer.push(arguments);
    };
  }
  w.gtag('js', new Date());
})(window);
