// 課堂同儕互評系統設定
// 老師在管理頁連線後，API_URL 會自動儲存在 localStorage
window.FEEDBACK_CONFIG = {
  API_URL: "", // 留空；老師頁第一次使用嚮導設定後自動帶入
  // 學生進入填寫頁時需輸入的班級代碼（設為空字串 "" 則不需要代碼）
  CLASS_CODES: { st: '904904', ch: '901901' },
};
