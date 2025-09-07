const dataTagSelector = prompt('Select Data', '[data-jsonurl].jsPinListener')
fetch(document.querySelector(dataTagSelector)?.dataset.jsonurl).then(async res => {
    const data = await res.json();

    if (!data) {
        alert('No data found');
        return;
    }

    console.log('Data:', data);

    const metaRoot = data.files['CR']['MP3'][0];

    // get title
    const title = metaRoot.title;

    // get audio src
    const audioSrc = metaRoot.file.url;

    // get paragraphs
    const markersData = metaRoot.markers.markers.reduce((acc, marker, index) => {
        acc[marker.mepsParagraphId.toString()] = marker;
        return acc;
    }, {});

    if (!markersData) {
        alert('No Marker Data found')
    }

    // get banner
    const banner = prompt('Enter the banner:');

    const firstEntry = {
        title,
        start: '0:00',
        end: '',
        type: 'video',
        url: audioSrc,
        banner,
    }

    // get paragraphs
    let paragraphSelector = prompt('Enter the paragraph selector:', 'p.jsHasMediaMarker.qu, h2.jsHasMediaMarker.du-textAlign--center, div.jsHasMediaMarker');
    const paragraphsData = Array.from(document.querySelectorAll(paragraphSelector)).reduce((acc, paragraph) => {
        
        const marker = markersData[paragraph.dataset.pid.toString()]

        if (!marker) {
            console.log('Marker not found:', paragraph);
            return acc;
        }

        acc.at(-1).end = marker.startTime;
        let newEntry = {
            title: paragraph.textContent,
            start: marker.startTime,
            end: '',
            type: 'video',
            url: audioSrc,
            banner,
        };

        acc.push(newEntry);

        return acc;
    }, [firstEntry]);


    console.log('Paragraphs data:', paragraphsData);

    // copy to clipboard
    const jsonData = JSON.stringify(paragraphsData, null, 2);

    (confirm('Copy to clipboard?') && navigator.clipboard.writeText(jsonData)) || prompt('Copy', jsonData);

    return paragraphsData;
}).catch(err => {
    console.error('Error:', err);
});