window.print = () => Android.print();
window.open = url => Android.open(url);
document.querySelector('#exp').onclick = () => Android.save(JSON.stringify(jobs));
