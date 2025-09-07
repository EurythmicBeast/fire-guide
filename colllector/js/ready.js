new Promise(resolve => {
    if (document.readyState === 'complete')
        return resolve();
    document.addEventListener('readystatechange', () => document.readyState === 'complete' && resolve());
});
