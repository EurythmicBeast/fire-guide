const {
  createClient,
  FunctionsFetchError,
  FunctionsRelayError,
  FunctionsHttpError,
} = supabase;

const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im11dWJneGN3b295a2phYWZkZWpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU2Mzc4NzIsImV4cCI6MjA3MTIxMzg3Mn0.w2Y0NdF5eLlfsF5jJp-aSU62kgBPUle4Jm9XpsYo91o';

const sb = createClient("https://muubgxcwooykjaafdejj.supabase.co", anonKey);

//
// async function checkAuth() {
//   const {
//     data: {user},
//   } = await sb.auth.getUser();
//
//   if (user) {
//     return;
//   }
//
//   const promptedUserEmail = prompt("User Email");
//
//   if (!promptedUserEmail) {
//     toasting("Auth", "User must be Signed in to use document fetch features");
//   }
//
//   const {data, error} = await sb.auth.signInWithOtp({
//     email: promptedUserEmail,
//     options: {
//       // set this to false if you do not want the user to be automatically signed up
//       shouldCreateUser: false,
//       //emailRedirectTo: window.location.href,
//       emailRedirectTo: "javascript:window.close()",
//     },
//   });
// }

// checkAuth();

function makeEditor(idValue, modeValue, conf) {
  const editor = CodeMirror.fromTextArea(document.getElementById(idValue), {
    mode: modeValue,
    theme: "dracula",
    lineNumbers: true,
    autoRefresh: true,
    lineWrapping: true,
    viewportMargin: Infinity,
    indentUnit: 2,
    indentWithTabs: false,
    smartIndent: true,
    electricChars: true,
    matchBrackets: true,
    autoCloseBrackets: true,
    styleActiveLine: true,
    foldGutter: true,
    gutters: ["CodeMirror-linenumbers", "CodeMirror-foldgutter"],
    // value: ``,
    ...conf
  });
  editor.refresh();
  return editor;
}

const documentURLInput = document.getElementById("document-url");

const documentHTMLOutput = makeEditor(
  "document-html-output",
  "application/x-ejs", {
    indentWithTabs: true
  });

const dataSelectorInput = document.getElementById("data-url-selector");
const dataUrlOutput = document.getElementById("data-url-output");

const paragraphSelectorInput = document.getElementById("paragraphs-selector");
const paragraphOutput = makeEditor("paragraphs-output", "text");

const defaultBannerInput = document.getElementById("default-banner");
const collectionOutput = makeEditor("collection-output", 'text/json');

const parser = new DOMParser();

const toastMessageElement = document.getElementById("messageToast");

async function fetchDocument() {
  const url = documentURLInput.value;
  if (!url) {
    return;
  }

  /*
  const {data, error} = await sb.functions.invoke("fetcher", {
      body: {
          url,
          method: "GET",
          body: null,
      },
      cache: "force-cache",
  });

  //*
  curl -L -X POST \
  -H 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im11dWJneGN3b295a2phYWZkZWpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU2Mzc4NzIsImV4cCI6MjA3MTIxMzg3Mn0.w2Y0NdF5eLlfsF5jJp-aSU62kgBPUle4Jm9XpsYo91o' \
  -H 'Content-Type: application/json' \
  --data '{"name":"Functions"}'
  */
  toasting('Fetching', url);

  await fetch("https://muubgxcwooykjaafdejj.supabase.co/functions/v1/fetcher", {
    method: "POST",
    body: JSON.stringify({
      url,
      method: "GET",
      body: null,
    }),
    cache: "force-cache",
    headers: {
      'Authorization': `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
    }
  })
    .catch(error => {
      // const errorMessage = error.context?.message;
      const {context: {message}} = error;
      toasting("Function returned an error", message);
    })
    .then(async res => {
      const {text} = await res.json();
      documentHTMLOutput.setValue(text);
      getDataUrl();
    })
}

function getDataUrl() {
  if (!documentHTMLOutput.getValue()) {
    return;
  }

  if (!dataSelectorInput.value) {
    return;
  }

  const targetDocument = parser.parseFromString(
    documentHTMLOutput.getValue(),
    "text/html"
  );
  const extractedURL = targetDocument.querySelector(dataSelectorInput.value)
    ?.dataset.jsonurl;

  dataUrlOutput.value = extractedURL || "";

  toasting("Extracted URL from document.", dataUrlOutput.value);
}

function displayParagraphTexts() {
  if (!paragraphSelectorInput.value || !documentHTMLOutput.getValue()) {
    return;
  }

  const targetDocument = parser.parseFromString(
    documentHTMLOutput.getValue(),
    "text/html"
  );

  const allParagraphs = Array.from(
    targetDocument.querySelectorAll(paragraphSelectorInput.value)
  );

  const paragraphOutputValue = allParagraphs.reduce(
    (acc, paragraph) => {
      return acc + paragraph.textContent.trim() + "\n";
    },
    ""
  );
  paragraphOutput.setValue(paragraphOutputValue);

  toasting("Paragraphs found", `Count: ${allParagraphs.length}`);
}


function fetchCollectDisplay() {
  if (
    !paragraphSelectorInput.value ||
    !dataUrlOutput.value ||
    !documentHTMLOutput.getValue()
  ) {
    return;
  }

  const targetDocument = parser.parseFromString(
    documentHTMLOutput.getValue(),
    "text/html"
  );

  toasting("Fetching URL data", dataUrlOutput.value);

  fetch(dataUrlOutput.value, {cache: "force-cache"})
    .then(async (res) => {
      const data = await res.json();

      if (!data) {
        alert("No data found");
        return;
      }

      console.log("Data:", data);

      // data.files.E.MP3[0]
      // data.files.HT.MP3[0]
      const metaRoot = Object.values(Object.values(data.files)?.[0])[0]?.[0];

      if (!metaRoot) {
        alert("No Data could be extracted from Data");
      }

      const title = metaRoot.title.trim();
      const audioSrc = metaRoot.file.url;
      const markersDataByPid = metaRoot.markers.markers.reduce(
        (acc, marker) => {
          acc[marker.mepsParagraphId.toString()] = marker;
          return acc;
        },
        {}
      );

      if (!markersDataByPid) {
        alert("No Marker Data found");
      }

      // get banner
      const banner = defaultBannerInput.value;

      const firstEntry = {
        title,
        start: "0:00",
        end: "",
        type: "video",
        url: audioSrc,
        banner,
      };

      // get paragraphs
      let paragraphOutputValue = "";
      const paragraphsData = Array.from(
        targetDocument.querySelectorAll(paragraphSelectorInput.value)
      ).reduce(
        (acc, paragraph) => {
          const marker = markersDataByPid[paragraph.dataset.pid.toString()];

          if (!marker) {
            console.log("Marker not found:", paragraph);
            return acc;
          }

          paragraphOutputValue += "\n" + paragraph.textContent;

          acc.at(-1).end = marker.startTime;
          let newEntry = {
            title: paragraph.textContent.trim(),
            start: marker.startTime,
            end: "",
            type: "video",
            loop: 2,
            url: audioSrc,
            banner,
          };

          acc.push(newEntry);

          return acc;
        },
        [firstEntry]
      );

      console.log("Paragraphs data:", paragraphsData);

      // copy to clipboard
      const jsonData = JSON.stringify(paragraphsData, null, 2);

      collectionOutput.setValue(jsonData);
    })
    .catch((err) => {
      console.error("Failed: Collection", err);
      alert(err);
    });
}

function debounce(delay, func) {
  let timeout;
  return function (...args) {
    const context = this;
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(context, args), delay);
  };
}

function toasting(header, message, options = {}, show = true) {
  console.log(header, message);
  const clonedElement = toastMessageElement.cloneNode(true);

  clonedElement.querySelector('.toast-header').innerText = header;
  clonedElement.querySelector('.toast-body').innerText = message;
  toastMessageElement.parentNode.appendChild(clonedElement)

  const toast = new bootstrap.Toast(clonedElement, {...options});
  if (show)
    toast.show();
  return toast;
}

function bounceWrap(handler) {
  const debouncedHandler = debounce(500, handler);

  function wrapper(event) {
    if (event instanceof KeyboardEvent) {
      if (!event.keyup) return;

      return debouncedHandler(event);
    }

    return handler(event);
  }

  return wrapper;
}

// function storeValuesInParams(){
//     const pageParams = new URLSearchParams(window.location.search);
//
//     Array.from(document.forms, form => {
//         Array.from(form.elements, formElement => {
//             if (!formElement.id || !formElement.value) return;
//
//             pageParams.set(`${form.id}${formElement.id}`, formElement.value);
//         })
//     })
//
//     console.log(pageParams)
//     // window.state.push()
// }

const fetchingDocument = bounceWrap(fetchDocument);
documentURLInput.addEventListener("change", fetchingDocument);

const gettingDataUrl = bounceWrap(getDataUrl);
// documentHTMLOutput.addEventListener("change", gettingDataUrl);
documentHTMLOutput.on("change", gettingDataUrl);
dataSelectorInput.addEventListener("change", gettingDataUrl);

// const displayingParagraphTexts = bounceWrap(displayParagraphTexts);
const displayingParagraphTexts = displayParagraphTexts;
documentHTMLOutput.on("change", displayingParagraphTexts);
paragraphSelectorInput.addEventListener("change", displayingParagraphTexts);

const collectingDisplay = bounceWrap(fetchCollectDisplay);
dataUrlOutput.addEventListener("change", collectingDisplay);
defaultBannerInput.addEventListener("change", collectingDisplay);

// collectionOutput.addEventListener("change", );

document.querySelector("form").addEventListener("submit", (e) => {
  e.preventDefault();
  fetchCollectDisplay();
});

async function copyForAttribute(event) {
  await navigator.clipboard.writeText(event.target.attributes.for.value);
}

document.querySelectorAll('label[for]').forEach(labelElement => {
  if (!labelElement.attributes.for) return;

  labelElement.title = labelElement.attributes.for.value;
  labelElement.addEventListener('dblclick', copyForAttribute);
})

function loadValuesFromParams() {
  const pageParams = new URLSearchParams(window.location.search);

  Array.from(document.forms, form => {
    Array.from(form.elements, formElement => {
      if (!formElement.id) return;

      const presetValue = pageParams.get(formElement.id);

      if (!presetValue) return;

      formElement.value = presetValue;

      formElement.dispatchEvent(new Event('change'));
    })
  })
}

loadValuesFromParams()