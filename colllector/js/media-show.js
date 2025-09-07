const mediaHTML = Array.from(
    document.querySelectorAll('img, audio, video')
).map(
    element => [
    element.outerHTML,
    '<textarea readonly style="field-sizing: content;" type="html" ondblclick="navigator.clipboard.writeText(this.innerHTML).catch(alert)">',
    element.outerHTML,
    '</textarea>',
    '<br>'
    ].join('\\n')
).reduce(
    (acc, element) => acc + element,
    '<!DOCTYPE html><html><head><base href="{window.location.href}" /></head><body>'
);
const htmlBlob = new Blob([mediaHTML], { type: 'text/html' });

URL.createObjectURL(htmlBlob);
