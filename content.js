//START FRONT-END SCRIPT
$(function(){
	displayCopyright(); 	//Create copyright line
	//initiateLogin(); 		//login from extension
	$("#submit").on("click",function(){
		initiateLogin();
	});
});



//establish a live communication between popup.js and service_worker.js
//the message is refer to "chrome.runtime.onConnect.addListener" in service_worker.js
//once connection is established, send request to background to update login status
const port = chrome.runtime.connect({name: "mfo_chrome_ext"});
port.postMessage({ loginRequest: "update" });

//message listener to receive response from service_worker.js
port.onMessage.addListener(function(msg) {
	//get login status
  //if login status is loading, send another update request, show spinner
  //if login status is logout, show login button
  //if login status is login, show main screen and send request for contents
	switch(msg.loginStatus){
		case "loading":
			port.postMessage({ loginRequest: "update" });
			$("#login_spinner").show();
			$("#login_box, #footer_box, #balance_box, #premier_box, #global_box").hide();
			break;
		case "logout":
			chrome.storage.local.remove("globalJSON");
			chrome.storage.local.remove("premierJSON");
			$("#login_spinner, #footer_box, #balance_box, #premier_box, #global_box" ).hide();
			$("#login_box").show();
			break;
		case "login":
			$("#login_spinner, #login_box").hide();
			$("#footer_box, #premier_box, #global_box").show();
			//post message for content APIs
			port.postMessage({ balanceRequest: "update" });
			port.postMessage({ premierRequest: "update" });
			port.postMessage({ globalRequest: "update" });
		default:
			break;
	}

	//pipe in balance info
	//if balance status is loading, show spinner
	//if balance status is complete, show contents
	switch(msg.balanceStatus){
		case "loading": 
			$("#tab_balance_spinner").show();
		  break;
		case "complete":
			$("#balance_spinner").hide();
			$("#balance_box, #login_header").show();
			chrome.storage.local.get("loginMessage", function(result){
				$("#balance_header").append(result.loginMessage);
			});
			chrome.storage.local.get("balanceInfo1", function(result){
			$("#data_balance").append(result.balanceInfo1);
				parseInt(result.balanceInfo1) >= 5 ? $("#data_cashout").show() : $("#data_cashout").hide();
			});
			chrome.storage.local.get("balanceInfo2", function(result){
				$("#data_creditcount").append(result.balanceInfo2);
			});
			break;
		default:
			break;
  }

	//pipe in premier studies
	//if status is loading, show spinner
	//if status is complete, show contents
	switch(msg.premierStatus){
		case "loading":
			$("#premier_spinner").show();
		  $("#premier_table").hide();
			break;
		case "complete":
			$("#premier_spinner").hide();
			$("#premier_table").show();
			chrome.storage.local.get("premierJSON", function(result){
				let json = JSON.parse(result.premierJSON);
				getSurveyList("premier", json);
			});
			break;
		default:
			break;
	}

	//pipe in global
	//if status is loading, show spinner
	//if status is complete, show contents
	switch(msg.globalStatus){
		case "loading":
			$("#global_spinner").show();
			$("#global_table").hide();
			break;
		case "complete":
			$("#global_spinner").hide();
			$("#global_table").show();
			chrome.storage.local.get("globalJSON", function(result){
				let json = JSON.parse(result.globalJSON);
				getSurveyList("global", json);
			});
			break;
		default:
			break;
	}
});

//login
async function initiateLogin(){
	const formData = new FormData();
	formData.append('Email', $("#email").val());
	formData.append('Password', $("#password").val());
	try{
		const login_resp = await fetch("#", {
			method: "POST",
			body: formData
		});
		const login_obj = await login_resp.json();
		port.postMessage({ loginRequest: "update" });
		return login_obj;
	}
	catch (error) {
		console.log(error);
	}
}

//FUNC CONSTRUCT SURVEY LIST
function getSurveyList(divID, json) {
  var shownRows = 3;  //set the default number shown on the list
  if (json[0].hasOwnProperty("message") ){
    //if no available data, json returens a object contains error message. display this message
    $( "#" + divID + "_message").append(json[0].message);
    $( "#" + divID + "_table" ).hide();
  }else{
    $( "#" + divID + "_table" ).show();
    for (var key in json){
      //Clone a new row, assign new ID and pipe Json value to each table cell
      $( "#" + divID + "_temp").clone().attr( "id", divID + "_survey_" + key ).appendTo( "#" + divID + "_table" );
      if ( key >= shownRows ) { $( "#" + divID + "_survey_"+ key ).addClass("hide"); }
      $( "#" + divID + "_survey_"+ key + " .survey_url" ).attr( "href", json[key].redir + "\/cEXT" );
      $( "#" + divID + "_survey_"+ key + " .survey_url" ).append( json[key].job_code ); 
      $( "#" + divID + "_survey_"+ key + " .survey_length" ).append( json[key].start + " to " + json[key].end + " minutes" );
      $( "#" + divID + "_survey_"+ key + " .survey_incentive" ).append( "$" + json[key].incentive );
      //highlight the new study
      var lastLogin = new Date(localStorage.loginLastAccess);
      var previousDay = new Date(new Date().getTime() - 86400000);
      var lastChecked = (lastLogin < previousDay) ? previousDay : lastLogin;
      //var lastChecked = previousDay;
      var surveyTime = new Date(json[key].active_date);
      //console.log("lastLogin:  " + lastLogin + "\nsurveyTime: " + surveyTime );
      if (lastChecked < surveyTime) { $( "#" + divID + "_survey_" + key ).addClass("new"); }
    }
  }
  $( "#" + divID + "_temp").hide();
  $( "#" + divID + "_table .hide" ).wrapAll( "<div class='slide_wrap' />");
  $( ".slide_wrap" ).hide();
  initiateSlider(divID, json.length - shownRows);
}

//FUNC SLIDER
function initiateSlider(divID, hiddenRows){
  if (hiddenRows > 0) { $( "#" + divID + "_slider").append("Show (" + hiddenRows + ") more studies") }
  $( "#" + divID + "_slider").show();
  $( "#" + divID + "_slider").bind("click", function (){
    $( "#" + divID + "_table .slide_wrap").slideToggle("fast");
    if ( $( "#" + divID + "_slider").text().includes("Show") ) {
      $( "#" + divID + "_slider").text("Hide Studies")
    }else if ( $( "#" + divID + "_slider").text().includes("Hide") ) {
      $( "#" + divID + "_slider").text("Show (" + hiddenRows + ") more studies")
    }
  });
}

//DISPLAY DYNAMIC COPYRIGHT
function displayCopyright() {
  const date = new Date();
  const fullyear = date.getFullYear();
  $("#copyright").append("All Rights Reserved - " + fullyear);
}
