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

function makeEditor(idValue, modeValue, conf = {}, validators = []) {
  if (modeValue === 'yaml') {
    function parseYaml(...args) {
      return jsyaml.load(...args);
    }

    validators = [...validators, parseYaml];

    conf = {
      mode: 'text/x-yaml',
      tabSize: 2,
      extraKeys: {
        "Ctrl-Q": function(cm){ cm.foldCode(cm.getCursor()); },
        "Tab": function (cm) {
          if (cm.somethingSelected()) {
            cm.indentSelection("add");
          } else {
            cm.replaceSelection("  ", "end");
          }
        },
        "Shift-Tab": function (cm) {
          cm.indentSelection("subtract");
        },
        "Ctrl-/": "toggleComment",
        "Cmd-/": "toggleComment"
      },
      ...conf
    }
  }

  const cmConf = {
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
  };

  const cmTextarea = document.getElementById(idValue);
  const validatorPreElement = document.createElement('pre')
  validatorPreElement.classList.add('validator');

  cmTextarea.insertAdjacentElement('afterend', validatorPreElement);
  const editor = CodeMirror.fromTextArea(cmTextarea, cmConf);
  if (validators?.length) {
    function ValidateAndReport (cm) {
      const failures = validators.reduce((failed, validator) => {
        try {
          if (!validator(cm.getValue())){
            // failed with now Exception
            return [...failed, validator.message];
          }
        }
        catch (e) {
          // failed with Exception
          return [...failed, e.toString()];
        }
        return failed;
      }, [])

      validatorPreElement.innerHTML = '';
      if (failures.length) {
        validatorPreElement.innerHTML = jsyaml.dump(failures);
      }
    }
    editor.on("change", ValidateAndReport);
  }

  editor.refresh();
  return editor;
}

const documentURLInput = document.getElementById("document-url");

const documentHTMLOutput = makeEditor(
  "document-html-output",
  "htmlmixed", {
    indentWithTabs: true
  });

const dataSelectorInput = document.getElementById("data-url-selector");
const dataUrlOutput = document.getElementById("data-url-output");
const mediaDataOutput = makeEditor('media-data-output', 'yaml', {}, []);

const paragraphSelectorInput = document.getElementById("paragraphs-selector");
const paragraphOutput = makeEditor("paragraphs-output", "yaml", {}, []);

const minimumMediaDefault = {
  type: "video",
  banner: "",
  loop: 2,
};
const mediaDefaultsEditor = makeEditor('default-media', 'yaml', {}, []);
mediaDefaultsEditor.setValue(jsyaml.dump(minimumMediaDefault));

const collectionOutput = makeEditor("collection-output", 'yaml', {}, []);

const parser = new DOMParser();

const toastMessageElement = document.getElementById("messageToast");

function settingField(fieldInstance, value) {
  let formElement = fieldInstance
  let cmEditorInstance = document.querySelector(`#${formElement?.id} + .CodeMirror`)?.CodeMirror;

  if (!fieldInstance.id) {
    cmEditorInstance = fieldInstance;
    formElement = cmEditorInstance.getWrapperElement()
  }

  const changeEvent = new Event('change');

  if (cmEditorInstance) {
    cmEditorInstance.setValue(value);
    // cmEditorInstance.triggerOnKeyUp(changeEvent);
    return;
  }

  // non cm editor
  formElement.value = value;
  formElement.dispatchEvent(changeEvent);
}

async function fetching(url) {
  toasting('Fetching', url);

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
  return fetch("https://muubgxcwooykjaafdejj.supabase.co/functions/v1/fetcher", {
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
    .then(async response => await response.json())
    .catch(error => {
      // const errorMessage = error.context?.message;
      const {context: {message}} = error;
      toasting("Function returned an error", message);
    })

}


function fetchDocument() {
  if (!documentURLInput.value) {
    return;
  }

  fetching(documentURLInput.value)
    .then(( { text } ) => {
      settingField(documentHTMLOutput, text);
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

  settingField(dataUrlOutput, extractedURL || "");
  toasting("Extracted URL from document.", dataUrlOutput.value);
}

async function fetchMediaData() {
    if (!dataUrlOutput.value) {
      return;
    }

  toasting('Fetching data...', dataUrlOutput.value);

  const res = await fetch(dataUrlOutput.value, {cache: "force-cache"})
  const data = await res.json();

  if (!data) {
    toasting("No data found");
    return;
  }

  // data.files.E.MP3[0]
  // data.files.HT.MP3[0]
  const metaRoot = Object.values(Object.values(data.files)?.[0])[0]?.[0];

  if (!metaRoot) {
    alert("No Data could be extracted from Data", data);
  }

  const title = metaRoot.title.trim();
  const mediaSrc = metaRoot.file.url;
  const markersDataByPid = metaRoot.markers.markers.reduce(
    (acc, marker) => {
      acc[marker.mepsParagraphId.toString()] = marker;
      return acc;
    },
    {}
  );

  if (!markersDataByPid) {
    toasting("No Marker Data found", metaRoot);
    return;
  }

  settingField(
    mediaDataOutput,
    jsyaml.dump({
      title,
      mediaSrc,
      markersDataByPid
    })
  );

}

function displayParagraphTexts() {
  if (
    !paragraphSelectorInput.value ||
    !documentHTMLOutput.getValue()) {
    return;
  }

  const targetDocument = parser.parseFromString(
    documentHTMLOutput.getValue(),
    "text/html"
  );

  const allParagraphsData = Array.from(
    targetDocument.querySelectorAll(paragraphSelectorInput.value),
    (paragraph) => {
      return {
        title: paragraph.textContent.trim(),
        _: {
          pid: paragraph.dataset.pid.toString()
        }
      }
    }
  );

  const paragraphsYAMLValue = jsyaml.dump(allParagraphsData);
  settingField(paragraphOutput, paragraphsYAMLValue);

  toasting("Paragraphs found", `Count: ${allParagraphsData.length}`);
}


function displayCollection() {
  if (
    !paragraphOutput.getValue() ||
    !documentHTMLOutput.getValue()
  ) {
    return;
  }

  let allParagraphsData = []
  try {
    allParagraphsData = jsyaml.load(paragraphOutput.getValue());
  } catch (error) {
    toasting("Paragraphs needed", error.toString());
    return;
  }

  let mediaData  = null;
  try {
    mediaData = jsyaml.load(mediaDataOutput.getValue())
  } catch (error) {
    toasting("Media Data needed", error.toString());
    return;
  }
  if (!mediaData) {
    return;
  }

  const {
    title,
    mediaSrc,
    markersDataByPid
  } = mediaData;

  let defaultMediaFromUser = {};
  try {
    defaultMediaFromUser = jsyaml.load(mediaDefaultsEditor.getValue());
  } catch (error) {
    toasting("Default Media Data failed", error.toString());
    defaultMediaFromUser = minimumMediaDefault;
  }

  const firstEntry = {
    title,
    start: "0:00",
    end: "",
    type: "video",
    url: mediaSrc,
    ...defaultMediaFromUser,
  };

  // get paragraphs
  const collectionData = allParagraphsData.reduce(
    (acc, paragraphData) => {
      const marker = markersDataByPid[paragraphData._.pid];

      if (!marker) {
        console.log("Marker not found:", paragraphData);
        return acc;
      }

      // delete meta
      delete paragraphData._;

      acc.at(-1).end = marker.startTime;
      let newEntry = {
        loop: 2,
        ...minimumMediaDefault,
        ...defaultMediaFromUser,
        ...paragraphData,

        start: marker.startTime,
        end: "",

        url: mediaSrc,
      };

      acc.push({...newEntry, });

      return acc;
    },
    [firstEntry]
  );

  console.log("Paragraphs data:", allParagraphsData);

  settingField(collectionOutput, jsyaml.dump(collectionData));

}

function debounce(delay, func) {
  let timeout;
  return function (...args) {
    const context = this;
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(context, args), delay);
  };
}

function toasting(header, message) {
  console.log(header, message);
  const clonedElement = toastMessageElement.cloneNode(true);

  clonedElement.querySelector('.toast-header-title').innerText = header;
  clonedElement.querySelector('.toast-body').innerText = message;
  clonedElement.querySelector('.toast-time').innerText = (new Date()).toLocaleTimeString();
  toastMessageElement.parentNode.appendChild(clonedElement)

  const toast = new bootstrap.Toast(clonedElement);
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

// local no bounce
// documentHTMLOutput.addEventListener("change", gettingDataUrl);
documentHTMLOutput.on("change", getDataUrl);
dataSelectorInput.addEventListener("change", getDataUrl);

// local no bounce
documentHTMLOutput.on("change", displayParagraphTexts);
paragraphSelectorInput.addEventListener("change", displayParagraphTexts);
// paragraphOutput

const fetchingMediaData = bounceWrap(fetchMediaData);
dataUrlOutput.addEventListener("change", fetchingMediaData);
// mediaDataOutput


// const collectingDisplay = bounceWrap(collectionDisplay);
mediaDataOutput.on("change", displayCollection);
paragraphOutput.on("change", displayCollection);
mediaDefaultsEditor.on("change", displayCollection);

document.querySelector("form").addEventListener("submit", async (e) => {
  e.preventDefault();

  /*
  *
  * [ASYNC] fetchDocument:
  *   from:
  *     - documentURLInput [USER]
  *   to:
  *     - documentHTMLOutput
  *
  * getDataUrl:
  *   from:
  *     - dataSelectorInput [USER]
  *     - documentHTMLOutput
  *   to:
  *     - dataUrlOutput
  *
  * [ASYNC] fetchMediaData:
  *   from:
  *     - dataUrlOutput
  *   to:
  *     - mediaDataOutput
  *
  * displayParagraphTexts:
  *   from:
  *     - paragraphSelectorInput
  *     - documentHTMLOutput
  *   to:
  *     - paragraphOutput
  *
  * displayCollection:
  *   from:
  *     - paragraphOutput
  *     - documentHTMLOutput
  *   to:
  *     - collectionOutput
  */

  /*
  *     - documentURLInput [USER]
  *     - dataSelectorInput [USER]
  *     - paragraphSelectorInput [USER]
  *
  *     - documentHTMLOutput -  [ASYNC] fetchDocument
  *     - dataUrlOutput - getDataUrl
  *     - mediaDataOutput - [ASYNC] fetchMediaData
  *     - paragraphOutput - displayParagraphTexts
  *     - collectionOutput - displayCollection
  * */

  if (!collectionOutput.getValue()) {
    displayCollection()
  }

  if (!paragraphOutput.getValue()) {
    displayParagraphTexts()
  }

  if (!mediaDataOutput.getValue()) {
    await fetchMediaData()
  }

  if (!dataUrlOutput.value) {
    getDataUrl()
  }

  if (!documentHTMLOutput.getValue()) {
    await fetchDocument()
  }

});

async function copyForAttribute(event) {
  await navigator.clipboard.writeText(event.target.attributes.for.value);
}

function toggleShowHide(e) {
  const element = document.querySelector(`#${e.target.dataset.for} + div.CodeMirror`) || document.getElementById(e.target.dataset.for);

  if (!element) {
    console.error("Could not find targeted element by for attribute", e);
    return;
  }

  element.style.display = e.target.checked ? 'block' : 'none';
}

document.querySelectorAll('label[for]').forEach(labelElement => {
  if (!labelElement.attributes.for?.value) return;

  const showHideInputCheck = document.createElement("input");
  showHideInputCheck.id = `show-hide-${labelElement.attributes.for.value}`
  showHideInputCheck.type = "checkbox";
  showHideInputCheck.checked = true;

  showHideInputCheck.dataset.for = labelElement.attributes.for.value;

  const showHideInputLabel = document.createElement("label");
  showHideInputLabel.innerText = ' '

  labelElement.parentElement.insertBefore(showHideInputCheck, labelElement);
  labelElement.parentElement.insertBefore(showHideInputLabel, labelElement);
  showHideInputCheck.addEventListener('change', toggleShowHide)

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

      settingField(formElement, presetValue);
    })
  })
}

loadValuesFromParams()