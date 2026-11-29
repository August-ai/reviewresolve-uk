// Set enquiryEndpoint to the public /exec URL from the ReviewResolve Apps Script deployment.
// The web app confirms each saved lead with its request reference.
// Leave empty to keep the download-only preview available until the web app is deployed.
window.REVIEWRESOLVE_CONFIG = Object.freeze({
  fees: Object.freeze({ preparation: 29, removal: 99 }),
  enquiryEndpoint: 'https://script.google.com/macros/s/AKfycbxmUfxt5J8wwFqKFNroIOl2QIXOBBNK_xLDTYyBtl54nVx7M2n4KexqTZErTGdPlrNY/exec'
});
