//add runtime communication
//receive live communication from popup.js
//if received message is "update", respond current loginStatus in chrome.storage
//keep sending loginStatus until the update request is end
let messager;

chrome.runtime.onConnect.addListener(function(port) {
  messager = port;
  console.assert(port.name === "mfo_chrome_ext");
  port.onMessage.addListener(function(msg) {
    if(msg.loginRequest == "update") { 
      checkLogin().then(resp => {
        port.postMessage({ loginStatus: resp });
      });
    }
    if(msg.balanceRequest == "update") { 
      getBalance().then(resp => {
        port.postMessage({ balanceStatus: resp });
      });
    }
    if(msg.premierRequest == "update") { 
      getPremier().then(resp => {
        port.postMessage({ premierStatus: resp });
      });
    }
    if(msg.globalRequest == "update") { 
      getGlobal().then(resp => {
        port.postMessage({ globalStatus: resp });
      });
    }
  });
});

//start app by check login
checkLogin();

//create alarm
chrome.alarms.create("checkUpdate", { periodInMinutes: 15 });

chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "checkUpdate") {
      console.log("The interval is set to 15 minutes, Checking updates..."); 
      checkLogin().then(resp => {
        messager.postMessage({ loginStatus: resp });
      });
    }
});


//add tab event listener
//the extension automaticly detects updated tabs
chrome.tabs.onUpdated.addListener(function(tabId, changeInfo, tab) { 
  if(changeInfo.status == "loading" && (tab.url.includes("#") || tab.url.includes("#") ) ){
    console.log("Tab Index: " + tab.index + ", status: " + changeInfo.status + ", URL: "+ tab.url);
    //check login status if tab complete redirect to above URL
    checkLogin().then(resp => {
      messager.postMessage({ loginStatus: resp });
    });
    
  }
}); 

//API call for login
async function checkLogin(){
  let status = "loading";
  try{
    const login_resp = await fetch('#');
    const login_obj = await login_resp.json();

    //parse json result
    if(login_obj.length == 1){
      if(login_obj[0].status == 0){
        status = "logout";
      }
    }
    else if(login_obj.length == 2){
      if(login_obj[1].status == 1){
        status = "login";
        chrome.storage.local.set({"loginLastAccess":login_obj[0].last_access});
        chrome.storage.local.set({"loginMessage":login_obj[1].message});
      } 
    }
  }
  catch (error) {
    console.log(error);
  }
  return status;
}

//API call for account balance
async function getBalance(){
  let status = "loading";
  try{
    const balance_resp = await fetch('#');
    const balance_obj = await balance_resp.json();

    //parse json object
    if (balance_obj[0] != null){
      status = "complete";
      chrome.storage.local.set({"balanceInfo1": balance_obj[0].Balance});
      chrome.storage.local.set({"balanceInfo2": balance_obj[0]["Credit Count"]});
    }
  }
  catch (error) {
    console.log(error);
  }
  return status;
}

//API call for premium studies
async function getPremier(){
  let status = "loading";
  try{
    const premier_resp = await fetch('#');
    const premier_obj = await premier_resp.json();

    status = "complete";
    console.log(premier_obj.length + ' Premier studies success running');
    chrome.storage.local.set({"premierJSON": JSON.stringify(premier_obj)});
  }
  catch (error) {
    console.log(error);
  }
  return status;
}

//API call for global studies
async function getGlobal(){
  let status = "loading";
  try{
    const global_resp = await fetch('#');
    const global_obj = await global_resp.json();

    status = "complete";
    console.log(global_obj.length + ' Global studies success running');
    chrome.storage.local.set({"globalJSON": JSON.stringify(global_obj)});
  }
  catch (error) {
    console.log(error);
  }
  return status;
}