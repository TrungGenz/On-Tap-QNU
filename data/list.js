/* Danh sách môn trên web. Trang quản trị tự ghi lại file này, không cần sửa tay. */
window.QNU_LIST=[{"id":"triet-hoc","v":1},{"id":"phap-luat","v":1},{"id":"kinh-te-chinh-tri","v":1},{"id":"cnxhkh","v":1},{"id":"tu-tuong-hcm","v":1}];
QNU_LIST.forEach(function(m){document.write('<script src="data/'+m.id+'.js?v='+m.v+'"><\/script>')});
