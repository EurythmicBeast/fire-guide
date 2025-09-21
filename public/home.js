
const auth = firebase.auth();
const db = firebase.firestore();

const editorCommonConfigs = {
    tabSize: 2,
    lineNumbers: true,
    autoRefresh: true,
    lineWrapping: true,
    indentUnit: 2,
    indentWithTabs: false,
    smartIndent: true,
    electricChars: true,
    matchBrackets: true,
    autoCloseBrackets: true,
    styleActiveLine: true,
    foldGutter: true,
    gutters: ["CodeMirror-linenumbers", "CodeMirror-foldgutter"],
};

const validateDataSchema = (new ajv7.Ajv({
    coerceTypes: true
})).compile(homeDataSchema);


const pageTitle = document.getElementById("window-title")

const contentDisplay = document.getElementById('content-display');
const countdownContainer = document.getElementById('countdown-container');
const countdownDisplay = document.getElementById('countdown');

const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const userInfo = document.getElementById('user-info');
const adminPanel = document.getElementById('admin-panel');
const showAdmin = document.getElementById('show-admin');
const showAdminCtrl = document.getElementById('show-admin-ctrl');

const itemCategorySelect = document.getElementById('category-select');
const itemSelect = document.getElementById('item-select');
const itemNameEdit = document.getElementById('item-name')

const yamlEditorElement = document.getElementById('yaml-editor');

const diffDisplay = document.getElementById('diff-display');
const showDiff = document.getElementById('show-diff');

const PostCollectionId = 'posts';
const UserCollectionId = 'users';

const HomePostDocumentId = 'home';
const GuestPostDocumentId = 'guest';

const RootCategoryValues = ['', '!']


let currentUser = null;
let isAdmin = false;
let editType = 'post';
let originalData = null;
let currentData = null;
let selectedPostId = null;

document.querySelector('label[for="yaml-editor"]').title = jsyaml.dump(homeDataSchema)

const yamlDumpOptions = {
    flowLevel: 5 ,
};

yamlEditorElement.placeholder = jsyaml.dump(homeDataSchema.properties);

const yamlEditor = CodeMirror.fromTextArea(yamlEditorElement, {
    ...editorCommonConfigs,
    value: yamlEditorElement.value,
    viewportMargin: Infinity,
    mode: 'text/x-yaml',
    theme: 'dracula',
    extraKeys: {
        "Tab": function(cm) {
            if (cm.somethingSelected()) {
                cm.indentSelection("add");
            } else {
                cm.replaceSelection("  ", "end");
            }
        },
        "Shift-Tab": function(cm) {
            cm.indentSelection("subtract");
        },
        "Ctrl-/": "toggleComment",
        "Cmd-/": "toggleComment"
    },
});
yamlEditor.refresh();

// Get post ID from URL parameter
function getPostId() {
    const params = new URLSearchParams(window.location.search);
    return params.get('post');
}

function isAdminMode() {
    // - no specific post
    // - mode=admin
    const params = new URLSearchParams(window.location.search);
    return !params.get('post') || params.get('mode') === 'admin';
}

// Authentication functions
function login() {
    const provider = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(provider).catch(error => {
        updateStatus('Login error: ' + error.message, 'error');
    });
}

function logout() {
    if (confirm('Are you sure you want to logout?')) {
        auth.signOut();
    }
}

// Auth state observer
auth.onAuthStateChanged(async function(user) {
    currentUser = user;
    isAdmin = user && isAdminMode() && await checkAdminStatus(user.uid);

    updateUI();
    await loadGuestContent();

    if (isAdmin) {
        await loadAdmin();
    }

});

// Check if user is admin
async function checkAdminStatus(uid) {
    try {
        const doc = await db.collection(UserCollectionId).doc(uid).get();
        return doc.exists && doc.data().role === 'admin';
    } catch (error) {
        console.error('Error checking admin status:', error);
        return false;
    }
}

// Update UI based on auth state
function updateUI() {
    loginBtn.style.display = currentUser ? 'none' : 'inline-block';
    logoutBtn.style.display = currentUser ? 'inline-block' : 'none';
    userInfo.textContent = currentUser ? `Logged in as: ${currentUser.displayName || currentUser.email}` : 'Not logged in (Guest)';

    showAdminCtrl.style.display = isAdmin ? 'block' : 'none';
    adminPanel.style.display = isAdmin && showAdmin.checked ? 'block' : 'none';
}

// Data operations
async function pullData() {
    const itemNameToPull = itemSelect.value || itemNameEdit.value;

    if (!itemNameToPull) {
        updateStatus('Please select or enter an item name', 'error');
        return;
    }

    try {
        const doc = await db.collection(getCollection()).doc(itemNameToPull).get();

        if (doc.exists) {
            originalData = doc.data();
            currentData = { ...originalData };
            validateDataSchema(currentData);
            const yamlText = jsyaml.dump(currentData, yamlDumpOptions);
            yamlEditor.setValue(yamlText);
            updateStatus('Data loaded successfully', 'success');
            updateDiff();
        } else {
            updateStatus('Item not found', 'error');
        }
    } catch (error) {
        updateStatus('Error loading data: ' + error.message, 'error');
    }
}

async function previewData() {
    let data = null;

    try {
        data = jsyaml.load(yamlEditor.getValue());
    } catch (error) {
        updateStatus(`Error: <pre>${error.message}</pre>`, 'error');
        return;
    }

    updateDiff();
    await processAndDisplayContent(data)
}

async function pushData() {
    const itemName = itemNameEdit.value || itemSelect.value;
    const yamlText = yamlEditor.getValue();


    if (!itemName) {
        updateStatus('Please select or enter an item name', 'error');
        return;
    }
    const baseCollection = db.collection(getCollection())

    if (!yamlText && !itemNameEdit.value) {
        if (confirm(`Please confirm wanting to DELETE ${itemName}`)) {
            await baseCollection.doc(itemName).delete();
            updateStatus('Data deleted successfully', 'success');
            originalData = currentData = null;
            updateDiff();
            await loadAdmin(); // Refresh the select list
        } else {
            updateStatus('Data deletion canceled', 'success');
        }
        return
    }


    try {
        const data = jsyaml.load(yamlText);

        if (!validateDataSchema(data)) {
            const errors = validateDataSchema.errors.map(err => `${err.instancePath} ${err.message}`).join('\n');
            updateStatus(`Validation errors: <pre> ${errors} </pre>`, 'error');
            return
        }

        await baseCollection.doc(itemName).set(data);
        updateStatus('Data saved successfully', 'success');
        originalData = { ...data };
        currentData = { ...data };
        updateDiff();
        await loadAdmin(); // Refresh the select list
    } catch (error) {
        updateStatus('Error saving data: ' + error.message, 'error');
    }
}

// Diff functionality
function diffData() {
    if (!originalData) return '';

    try {
        const yamlText = yamlEditor.getValue();
        const newData = jsyaml.load(yamlText);
        currentData = newData;

        const originalYaml = jsyaml.dump(originalData, yamlDumpOptions);
        const newYaml = jsyaml.dump(newData, yamlDumpOptions);

        return  Diff.createPatch('data', originalYaml, newYaml, 'Original', 'Current');
    } catch (error) {
        return 'Error creating diff: ' + error.message;
    }
}

function updateDiff() {
    if (!showDiff.checked) {
        return;
    }

    if (originalData) {
        const diff = diffData();
        diffDisplay.innerHTML = `<pre>${diff}</pre>`;
    }
}

// UI helpers
async function toggleEditType() {
    editType = document.querySelector('input[name="edit-type"]:checked').value;
    await loadAdmin();
}

function toggleAdmin() {
    adminPanel.style.display = showAdmin.checked ? 'block' : 'none';
}

function toggleDiff() {
    diffDisplay.style.display = showDiff.checked ? 'block' : 'none';
    if (showDiff.checked) {
        updateDiff();
    }
}

// function cancelEdit() {
//     yamlEditor.setValue('');
//     itemNameEdit.value = '';
//     itemSelect.value = '';
//     originalData = null;
//     currentData = null;
//     updateStatus('Edit cancelled', 'info');
//     updateDiff();
// }


async function loadAdmin() {
  await loadAdminCategories();
  await loadAdminItems();

}

function getCollection() {
  return editType === 'post' ? PostCollectionId : UserCollectionId;
}


async function loadAdminCategories() {
  // categories
  try {
    itemCategorySelect.innerHTML = `
        <option value="...">Select ${editType} Category...</option>
        <optgroup label="Special filters:"></optgroup>
        <option value="!">...categories ( ! )</option>
        <option value="?">...unknown items ( ? )</option>
        <option value="*">...categorized items ( * )</option>
        <option value="**">...altogether: categories + items ( ** )</option>
        <optgroup label="Explicit Categories:"></optgroup>
    `;

    const snapshot = await db.collection(getCollection()).where('category', 'in', RootCategoryValues).get();

    snapshot.forEach(doc => {
      const option = document.createElement('option');
      option.textContent = doc.id;
      option.value = doc.id;

      itemCategorySelect.appendChild(option);
    });
  } catch (error) {
    updateStatus('Error loading categories: ' + error.message, 'error');
  }

  await loadAdminItems()
}

async function loadAdminItems() {
    if (!isAdmin) return;

    itemSelect.innerHTML = `<option value="">Select ${editType} ( ${itemCategorySelect.value} )...</option>`;
    const baseCollection = db.collection(getCollection());
    let snapshotFilter;

    let collection;
    switch (itemCategorySelect.value) {
      case '*':
        // categorized - category has a value
        collection = baseCollection.where('category', '>', '');
        break;
      case '**':
        // altogether - not filter
        collection = baseCollection;
        break;
      case '?':
        // filtering unknown/unexpected categories
        let validCategories = [...RootCategoryValues];
        itemCategorySelect.querySelectorAll('option')
          .forEach(optionElement => {
            if (optionElement.value.match(/^\w+$/)) validCategories.push(optionElement.value);
          });

        snapshotFilter = ({category}) => {
          return !validCategories.includes(category);
        }
        collection = baseCollection
        break;
      case '!':
        collection = baseCollection.where('category', 'in', RootCategoryValues);
        break;
      default:
        collection = baseCollection.where('category', '==', itemCategorySelect.value);
        break;
    }

    // items
    try {
      const snapshot = await collection.get();

      snapshot.forEach(doc => {
        if (!!snapshotFilter && !snapshotFilter(doc.data())) return;

        let textContent;
        if (editType === UserCollectionId) {
          const userData = doc.data();
          textContent = `${ userData.role || 'user' } : ${ userData.displayName || userData.email }`
        }

        const option = document.createElement('option');
        option.textContent = textContent ? `${textContent} (${doc.id})` : doc.id;
        option.value = doc.id;

        itemSelect.appendChild(option);
        });
    } catch (error) {
        updateStatus('Error loading items: ' + error.message, 'error');
    }
}

async function loadGuestContent() {
    const postId = getPostId();
    const basePostCollection = db.collection(PostCollectionId);

    let docRef = basePostCollection.doc(postId || (currentUser?.uid ? HomePostDocumentId : GuestPostDocumentId));

    if (!postId && currentUser?.uid) {
      docRef = db.collection(UserCollectionId).doc(currentUser.uid);
    }

    try {
        let data = null;

        const doc = await docRef.get();

        if (doc.exists) {
          data = doc.data();
        }

        if (!data) {
            // attempt default guest data
            const guestDoc = await basePostCollection.doc(GuestPostDocumentId).get();
            if (guestDoc.exists) {
                data = guestDoc.data();
            }
        }

        await processAndDisplayContent(data);
    } catch (error) {
        displayContentError(error)
    }
}

async function processAndDisplayContent(data) {
    if (!data) {
        contentDisplay.innerHTML = '<p>No content available</p>';
        return;
    }

    let context = {
        ...data,
        user: currentUser,
        window,
    };
    
    let postPath = [];
    
    while (true) {
        if (data.generate) {
            if (data.generate.context) {
                const contextFunction = Function('user', 'window', 'data', `'use strict'; \n${data.generate.context}`);
                context = contextFunction(currentUser, window, data)
        
                if (!data.generate.yaml){
                    data = { ...data, ...{ generate: null }, ...context }
                }
            }
        
            if (data.generate?.yaml) {
                try {
                    const generatedYaml = Mustache.render(data.generate.yaml, context);
                    const generatedData = jsyaml.load(generatedYaml);
        
                    data = { ...data, ...{ generate: null }, ...generatedData };
        
                } catch (error) {
                    displayContentError(error, `<pre>${error.message}</pre>`);
                    return
                }
            }

        }

        if (data.post) {
            postPath.push(data.post);
            const subDoc = await db.collection(PostCollectionId).doc(data.post).get();
            if (subDoc.exists) {
                data = { ...data, ...{ post: null }, ...subDoc.data() }
            } else {
                data.markdown = `# 404 \n## No post (${data.post})\n - ${postPath.join('->')}`
                break;
            }
        }

        if (!data.post && !data.generate) {
            break;
        }
    }

    if (!validateDataSchema(data)) {
        const errors = validateDataSchema.errors.map(err => `${err.instancePath} ${err.message}`).join('\n');
        displayContentError(validateDataSchema.errors, `Invalid YAML: <pre>${errors}</pre>`);
        return;
    }

    displayContent(data);
}

function displayContentError(error, message) {
    contentDisplay.innerHTML = message || '<p>Error loading content</p>';
    console.error('Error loading content:', error);
}

function resizeIframe(obj){
    obj.style.height = window.innerHeight + 'px';
}
window.addEventListener('resize', () => {
    const iframe = contentDisplay.querySelector('iframe');
    if (iframe) {
        resizeIframe(iframe);
    }
});

function showStorageValue(event) {
  const storageValueDisplay = document.getElementById('storage-yaml');
  if (!storageValueDisplay) return;

  storageValueDisplay.style.display = event.target.checked ? 'block' : 'none'
}

function displayContent(data) {
    let html = '';

    if (data.title) {
        pageTitle.innerText;
    }

    if (data.markdown) {
        html += marked.parse(data.markdown);
    }

    if (data.frame) {
        html += `<div><iframe src="${data.frame}" width="100%" style="border: none; overflow: hidden; display: block; resize: vertical;" onload="resizeIframe(this)"></iframe></div>`;
    }

    if (data.storage) {
        // Display storage data as formatted JSON
        html += `<div>
        <input type="checkbox" id="show-storage" onchange="showStorageValue" >
        <label for="show-storage">Show Storage</label>
        <textarea id="storage-yaml" rows="9" style="width: 99%; display: none;" readonly>${jsyaml.dump(data.storage)}</textarea>
        </div>`;

        // TODO: deprecate this
        // if (typeof(data.storage) === 'array') {
        //     data.storage.forEach(item => {
        //         if (!item.value) {
        //             localStorage.removeItem(item.key);
        //         } else if (typeof(item.value) === 'string') {
        //             localStorage.setItem(item.key, item.value);
        //         } else {
        //             localStorage.setItem(item.key, JSON.stringify(item.value));
        //         }
        //
        //     });
        // }

        if (typeof(data.storage) === 'object') {
            Object.keys(data.storage).forEach(key => {
                const value = data.storage[key];
                
                if (!value) {
                    localStorage.removeItem(key);
                } else if (typeof(value) === 'string') {
                    localStorage.setItem(key, value);
                } else {
                    localStorage.setItem(key, JSON.stringify(value));
                }
            });
        }

    }
    
    if (data.redirect) {
        html += `
        <div><h3>Redirect:</h3>
        <pre>${data.redirect}</pre></div>
        <p><a href="${data.redirect}">Click here to redirect</a></p>
        `;
    }

    if (data.show) {
        html += `<div><h3>Showing:</h3>
        <pre>${data.show}</pre></div>
        <p><button onclick="handleAction(${JSON.stringify({show:data.show})});">Click here to show</button></p>
        `;
    }

    contentDisplay.innerHTML = html;

    if (!data.countdown) {
        handleAction(data);
        return;
    }
    
    
    countdownContainer.style.display = 'block';
    let countdown = data.countdown;

    const timer = setInterval(() => {
        countdownDisplay.textContent = countdown;
        countdown--;

        if (countdown < 0) {
            clearInterval(timer);
            handleAction(data);
        }

        if (isAdmin) {
            clearInterval(timer);
        }
    }, 1000);

    countdownContainer.addEventListener('click', () => {
        clearInterval(timer);
        console.log('Countdown stopped', countdown, 'timer', timer);
    })
}

function handleAction(data) {
    // Handle redirect
    if (data.redirect) {
        window.history.pushState({}, '', data.redirect);
        window.location.href = data.redirect;   
    }
    
    if (data.show) {
        htmx.ajax('GET', data.show, {
            target: '#content-display',
            swap: 'innerHTML',
        });
    }
}

function updateStatus(message, type, delay) {
    const statusBar = document.getElementById('status-bar');
    const htmlMessage = `<span style="color: ${type === 'error' ? 'red' : type === 'success' ? 'green' : 'blue'}">${message}</span>`;
    statusBar.innerHTML = htmlMessage;

    setTimeout(() => {
        if (statusBar.innerHTML === htmlMessage)
        statusBar.innerHTML = '';
        }, delay || 1000*10)
}

// Initialize
window.addEventListener('load', () => {
    selectedPostId = getPostId();
    updateUI();
});

itemCategorySelect.addEventListener('change', () => {
  loadAdminItems()
})

itemSelect.addEventListener('change', (event) => {
  itemNameEdit.value = event.target.value;
  pullData();
})
