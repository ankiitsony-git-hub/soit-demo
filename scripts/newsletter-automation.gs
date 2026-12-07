// SoIT RGPV Newsletter Automation — Google Apps Script
// This script provides the installable edit trigger for the EmailCampaigns send_now checkbox.
// Setup instructions:
// 1. Open your Newsletter Google Sheet: https://docs.google.com/spreadsheets/d/<NEWSLETTER_SPREADSHEET_ID>/edit
// 2. Click Extensions -> Apps Script.
// 3. Paste the contents of this file into Code.gs.
// 4. In Project Settings (gear icon) -> Script Properties, add:
//    - BACKEND_URL: https://soitrgpv.ac.in (or your deployment URL)
//    - APPS_SCRIPT_SECRET: <shared secret matching NEWSLETTER_APPS_SCRIPT_SECRET>
// 5. Run setupSheetTriggers() once to automatically register the installable trigger.

// Sheet name and header constants
var SHEET_NAME_CAMPAIGNS = "EmailCampaigns";
var COLUMN_CAMPAIGN_ID = "campaign_id";
var COLUMN_ISSUE_ID = "issue_id";
var COLUMN_SUBJECT = "subject";
var COLUMN_STATUS = "status";
var COLUMN_SEND_NOW = "send_now";

// Retrieve configured Script Properties securely
function getScriptConfig() {
  var props = PropertiesService.getScriptProperties();
  var backendUrl = (props.getProperty("BACKEND_URL") || "").replace(/\/+$/, "");
  var secret = props.getProperty("APPS_SCRIPT_SECRET") || "";
  if (!backendUrl || !secret) {
    throw new Error("Missing Script Properties: Set BACKEND_URL and APPS_SCRIPT_SECRET in Project Settings.");
  }
  return { backendUrl: backendUrl, secret: secret };
}

// Map header names to 1-based column indices
function getColumnIndexMap(sheet) {
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i]).trim();
    if (h) {
      map[h] = i + 1;
    }
  }
  return map;
}

// Installable Edit Trigger: Watch EmailCampaigns for send_now checkbox clicks
function onEditCampaignTrigger(e) {
  if (!e || !e.range) return;

  var sheet = e.range.getSheet();
  if (sheet.getName() !== SHEET_NAME_CAMPAIGNS) return;

  var editedRow = e.range.getRow();
  if (editedRow <= 1) return;

  var colMap = getColumnIndexMap(sheet);
  var sendNowCol = colMap[COLUMN_SEND_NOW];
  if (!sendNowCol) return;

  var editedCol = e.range.getColumn();
  if (editedCol !== sendNowCol) return;

  var val = e.range.getValue();
  var isChecked = val === true || String(val).trim().toUpperCase() === "TRUE";
  if (!isChecked) return;

  var campaignIdCol = colMap[COLUMN_CAMPAIGN_ID];
  var issueIdCol = colMap[COLUMN_ISSUE_ID];
  var subjectCol = colMap[COLUMN_SUBJECT];
  var statusCol = colMap[COLUMN_STATUS];

  var campaignId = campaignIdCol ? String(sheet.getRange(editedRow, campaignIdCol).getValue()).trim() : "";
  var issueId = issueIdCol ? String(sheet.getRange(editedRow, issueIdCol).getValue()).trim() : "";
  var subject = subjectCol ? String(sheet.getRange(editedRow, subjectCol).getValue()).trim() : "";
  var currentStatus = statusCol ? String(sheet.getRange(editedRow, statusCol).getValue()).trim().toLowerCase() : "";

  // Auto-generate campaign ID if missing
  if (!campaignId && campaignIdCol) {
    campaignId = "camp_" + new Date().getTime();
    sheet.getRange(editedRow, campaignIdCol).setValue(campaignId);
  }

  // Prevent double sending of completed campaigns
  if (currentStatus === "completed") {
    e.range.setValue(false);
    return;
  }

  if (!issueId) {
    if (statusCol) {
      sheet.getRange(editedRow, statusCol).setValue("failed");
    }
    e.range.setValue(false);
    return;
  }

  var config;
  try {
    config = getScriptConfig();
  } catch (err) {
    Logger.log("Config error: " + err.message);
    return;
  }

  var endpoint = config.backendUrl + "/api/newsletter/campaign";
  var payload = {
    action: "trigger",
    campaignId: campaignId,
    issueId: issueId,
    subject: subject,
    rowIndex: editedRow
  };

  var options = {
    method: "post",
    contentType: "application/json",
    headers: {
      Authorization: "Bearer " + config.secret,
      // Bypasses localtunnel and ngrok interstitial reminder pages during local development
      "Bypass-Tunnel-Reminder": "true",
      "ngrok-skip-browser-warning": "true",
      "User-Agent": "SoIT-AppsScript-Automation"
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  try {
    var response = UrlFetchApp.fetch(endpoint, options);
    var code = response.getResponseCode();
    var responseText = response.getContentText();
    var result = {};
    try {
      result = JSON.parse(responseText);
    } catch (parseErr) {
      // Server returned HTML or non-JSON error (e.g. 404 page if not deployed yet)
      result = {
        message: "HTTP " + code + (code === 404 ? " Not Found (Website not deployed yet)" : " Non-JSON response")
      };
    }

    if (code >= 200 && code < 300 && result.success) {
      if (statusCol) {
        // Next.js will update to 'completed' once all emails finish in background
        sheet.getRange(editedRow, statusCol).setValue("processing");
      }
      e.range.setValue(false);
    } else {
      if (statusCol) {
        var errMsg = result.message || ("HTTP " + code);
        // Strip any HTML tags and limit length cleanly
        var cleanMsg = String(errMsg).replace(/<[^>]*>/g, "").trim().substring(0, 50);
        sheet.getRange(editedRow, statusCol).setValue("failed: " + (cleanMsg || "HTTP " + code));
      }
      e.range.setValue(false);
    }
  } catch (netErr) {
    Logger.log("Network error calling backend: " + netErr.toString());
    if (statusCol) {
      sheet.getRange(editedRow, statusCol).setValue("failed: Network error");
    }
    e.range.setValue(false);
  }
}

// Setup helper to create the installable edit trigger
function setupSheetTriggers() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    var t = triggers[i];
    if (t.getHandlerFunction() === "onEditCampaignTrigger") {
      ScriptApp.deleteTrigger(t);
    }
  }

  ScriptApp.newTrigger("onEditCampaignTrigger")
    .forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet())
    .onEdit()
    .create();

  Logger.log("Installed edit trigger 'onEditCampaignTrigger' for EmailCampaigns.");
}
