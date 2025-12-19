// this script handle the popup UI for a focus mode.

//for glovel veriable to store track data

let blockedSites = [];
let isFocusModeOn = false;
let timerEndTime = null;

//wnen popup open lode data from ui to store l

document.addEventListener('DOMContentLoaded', function(){
    loadDataAndUpdateUI();
    checkTimerStatus();  //check timer is runing or not
});

// function to load block site.............UI
function loadDataAndUpdateUI(){
    chrome.storage.sync.get(['blockedSites', 'isFocusModeOn', 'timerEndTime'],
        function(result){
            blockedSites = result.blockedSites || []; //defult empty array
            isFocusModeOn =result.isFocusModeOn || false; //default to false
            timerEndTime = result.timerEndTime || null; // defult to null .

            updateBlockedListUI(); //show list in popup
            updateToggleUI(); //set checkbox

            updateBlockingRules(); //remove and aply blocking rule
            updateTimerUI(); //show time stat

        }
    );
}

//function to update UI
function updateBlockedListUI(){
    const listElement = document.getElementById('blockedList');
    listElement.innerHTML = ''; // clear the list at firt

    blockedSites.forEach(function(siteObj, index){
        const listItem = document.createElement('li');
        listItem.textContent = siteObj.site + (siteObj.blockSubdomains ?'( with subdomains)': '');

        //add a remove button for each site
        const removeButton = document.createElement('span');
        removeButton.textContent = 'Remove';
        removeButton.className = 'remove-btn';
        removeButton.onclick = function() {
         removeSite(index);  //to remove site when click remove ,
        };
        listItem.appendChild(removeButton);
        listElement.appendChild(listItem);
    });

}

//function to update Checkbox user.I
function updateToggleUI() {
    document.getElementById('focusToggle').checked = isFocusModeOn;
}

// function to update timer interface..........

function updateTimerUI() {
    const statusElement = document.getElementById('timerStatus');
    if (timerEndTime) {
        const remaining = Math.max(0, Math.ceil((timerEndTime - Date.now())/60000));
        // minutes left
        statusElement.textContent = ` Timer running: ${remaining} minutes left. `;

    }
    else {
        statusElement.textContent = 'No timer set.';
    }
}

// function to add a new site to blocked
function addSite() {
    const inputElement = document.getElementById('siteInput');
    const subdomainCheckbox = document.getElementById('subdomainCheckbox');
    const newSite = inputElement.value.trim().toLowerCase();
    const blockSubdomains = subdomainCheckbox.checked;


 //check basic of domains
 const domainRegex = /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!newSite) {
    showStatusMessage('please enter a site.', 'red');
    return;
 }
 if (!domainRegex.test(newSite)) {
    showStatusMessage('Invalid site format. enter a correct format.','red');
    return;
 }
 if (blockedSites.some(obj => obj.site === newSite)){
    showStatusMessage('Site already blocked.', 'orange');
    return;
 }
 //add to array,
 blockedSites.push({site: newSite, blockSubdomains: blockSubdomains });
 saveDataAndUpdateUI();
 showStatusMessage('site added!','green');
 inputElement.value = ''; //clear inpute data
 inputElement.focus(); // focus  back
}

//function to remove a site from blocked list
function removeSite(index) {
    blockedSites.splice(index,1); // remove from array
    saveDataAndUpdateUI();
    showStatusMessage('Site removed.', 'green');
}

//function to handle toggle changes
function toggleFocusMode() {
    isFocusModeOn = document.getElementById('focusToggle').checked;
    saveDataAndUpdateUI();
}
//function to start focus timer
function startTimer() {
    const timerInput = document.getElementById('timerInput');
    const minutes = parseInt(timerInput.value);
    if (!minutes || minutes <=0 ){
        showStatusMessage('Enter a valid number of minutes. (e.g":10)','red');
        return;
    }
    //set end time
    timerEndTime = Date.now() + (minutes * 60000);
    isFocusModeOn = true; //auto focus mode on
    saveDataAndUpdateUI();
    showStatusMessage(`Timer started for ${minutes} minutes.`, 'green');

    //setTimeout to auto-turn off
    setTimeout(function(){
        isFocusModeOn = false;
        timerEndTime = null;
        saveDataAndUpdateUI();
        showStatusMessage('timer ended! Focus Mode turned off.', 'blue');
    }, minutes*60000);
}

//function to reset all...
function resetAll() {
    blockedSites = [];
    isFocusModeOn = false;
    timerEndTime =null;
    saveDataAndUpdateUI();
    showStatusMessage('Everything reset!', 'green');
}

//function to check & update timer
function checkTimerStatus() {
    setInterval(function() {
        if (timerEndTime && Date.now() >= timerEndTime) {
            isFocusModeOn = false;
            timerEndTime = null;
            saveDataAndUpdateUI();
            showStatusMessage('Timer ended! Focus Mode turned off.', 'blue');
        }
        updateTimerUI();
    },1000);
}

// function to show message of status
function showStatusMessage(message,color) {
    const statusElement = document.getElementById('statusMessage');
    statusElement.textContent = message;
    statusElement.style.color = color;
    setTimeout(function() {
        statusElement.textContent = '';
    },3000);
    // clear after 3 sec
}

//function to save data and uplode UI
function saveDataAndUpdateUI() {
chrome.storage.sync.set({ blockedSites: blockedSites, isFocusModeOn: isFocusModeOn, timerEndTime: timerEndTime }, 
    function() {
        if (chrome.runtime.lastError) {
            console.error('Error saving data.', 'red');
            return;
        }
        //refresh the list
        updateBlockedListUI();
        //refresh toggle
        updateToggleUI();
        //updatr blocking
        updateBlockingRules();
    }
);
}

//function to update blocking rules ..
function updateBlockingRules() {
    //1st remove all existing rule
    chrome.declarativeNetRequest.getDynamicRules(function(existingRules) {
        const ruleTdsToRemove = existingRules.map(rule => rule.id);

        chrome.declarativeNetRequest.updateDynamicRules(
            {
                removeRuleIds: ruleTdsToRemove
            }, function() {
                if (chrome.runtime.lastError) {
                    console.error('Error removing rules:', chrome.runtime.lastError);
                    return;
                }

                //If focus mode is ON, add new rules to block sites
                if (isFocusModeOn && blockedSites.length > 0) {
                    const newRules = [];
                    blockedSites.forEach(function(siteObj, index) {
                        const baseRule = {
                            id: index + 1,
                            priority: 1,
                            action: {
                                type: 'redirect',
                                redirect: {
                                    url: 'data:text/html,<html><head><style>body{text-align:center;font-family:Arial;}h1{color:red}</style></head><body><h1>Stay Focused! This site is blocked.</h1><p>Time to get back to work!</p></body></html>'
                                }
                            },
                        condition: {
                            urlFilter: `*://${siteObj.site}/*`,
                            resourceTypes: ['main_frame']
                        }
                    };
                    newRules.push(baseRule);
                    // blocking sub-domains ...
                    if (siteObj.blockSubdomains) {
                        newRules.push({
                            id: index + 1000,
                            priority: 1,
                            action: baseRule.action,
                            condition: {
                                urlFilter: `*://*.${siteObj.site}/*`,
                                resourceTypes: ['main_frame']
                            }
                        });
                    }
                    });
                    chrome.declarativeNetRequest.updateDynamicRules({
                        addRules: newRules
                    }, function(){
                        if (chrome.runtime.lastError) {
                            console.error('Error adding rules:', chrome.runtime.lastError);
                        } else {
                            console.log('Blocking rules updated.');
                        }
                    });
                }
            });
    });
}

//event Listener for buttons and toggle
document.getElementById('addButton').addEventListener('click', addSite);
document.getElementById('focusToggle').addEventListener('change', toggleFocusMode);
document.getElementById('startTimerButton').addEventListener('click', startTimer);
document.getElementById('resetButton').addEventListener('click', resetAll);

//allow adding site by enter button 
document.getElementById('siteInput').addEventListener('keypress', function(event) {
    if (event.key === 'Enter'){
        addSite();
    }
});