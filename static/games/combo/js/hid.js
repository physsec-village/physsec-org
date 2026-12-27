const pinpadKeys = [
    ['1','2','3'],
    ['4','5','6'],
    ['7','8','9'],
    ['*','0','#']
];

/**
 * @typedef {"finger" | "inkOne" | "wipeOne" | "none"} Tool
 */

/**
 * The global game state object
 * @param {string} correctCode the correct 4-digit code, zero padded
 * @param {string} enteredCode the code the user has entered so far
 * @param {Tool} selectedTool
 * @param {boolean} wait true if inputs should be blocked
 * @param {Array<number>} inkLevels the amount of UV ink on each button. 0 = none, 1 = max. same order as `pinpadKeys`
 * @param {bool} uvOn true if the UV light is on
 * @param {number} fingerInkLevel how much UV ink is there on the user's finger. 0 = none, 1 = max
 * @param {number} otherFingerInkLevel how much UV ink is there on the person who enters the correct code's finger. 0 = none, 1 = max
 */
const globalGameState = {
    correctCode: "",
    enteredCode: "",
    selectedTool: "none",
    wait: false,
    inkLevels: Array(12).fill(0),
    uvOn: false,
    fingerInkLevel: 0,
    otherFingerInkLevel: 0,
};

/**
 * The number of milliseconds the pressed class should remain on the button
 */
const buttonPressMillis = 250;

/**
 * The number of milliseconds the "The Following Day" image should be shown for
 */
const theFollowingDayMillis = 600;

/**
 * The number of milliseconds the lightbar should be green when the player wins
 */
const winLightbarMillis = 2000;

/**
 * Get the index of a given button in the flattened `pinpadKeys` array
 * @param {string} btnName a single character indicating the button name
 * @returns {number|undefined} the index if found, undefined if not
 */
function buttonNameToIndex(btnName) {
    let idx = 0;
    for(const name of pinpadKeys.flat()){
        if(name == btnName) return idx;
        idx++;
    }
}

function resetCode() {
    globalGameState.correctCode = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
}

/**
 * @param {Tool} tool 
 */
function toolNameToCursor(tool){
    switch (tool) {
        case "finger":
            return "url(hand.cur), pointer";
        case "inkOne":
            return "url(marker.cur), pointer";
        case "wipeOne":
            return "url(napkin-cursor.png), pointer";
        case "none":
        default:
            return "default";
    }
}

function updateCursor() {
    const pinpad = document.getElementsByClassName('pinpad')[0];
    const buttonContainer = pinpad.getElementsByClassName('pinpad__button-container')[0];
    document.body.style.cursor = toolNameToCursor(globalGameState.selectedTool);
    pinpad.style.cursor = toolNameToCursor(globalGameState.selectedTool);
    buttonContainer.style.cursor = toolNameToCursor(globalGameState.selectedTool);
}

function updateUv() {
    const keysFlat = pinpadKeys.flat();
    for(let i = 0; i < globalGameState.inkLevels.length; i++) {
        document.getElementById(`uv-${keysFlat[i]}`).style.opacity = globalGameState.uvOn ? globalGameState.inkLevels[i] : 0;
    }
}

/**
 * @param {string} button single letter button label
 * @param {"user" | "other"} who which ink level to use
 */
function doUvTransfer(button, who = "user") {
    const transferCoeff = 0.3;
    const lossCoeff = 0.3;
    const thisIndex = buttonNameToIndex(button);
    const thisInkLevel = globalGameState.inkLevels[thisIndex];
    const inkDifference = Math.abs(
        (who == "user" ? globalGameState.fingerInkLevel : globalGameState.otherFingerInkLevel)
        - thisInkLevel);

    if(who == "user"){
        if(globalGameState.fingerInkLevel >= thisInkLevel) {
            globalGameState.fingerInkLevel -= inkDifference * transferCoeff;
            globalGameState.inkLevels[thisIndex] += inkDifference * transferCoeff;
        } else {
            globalGameState.fingerInkLevel += inkDifference * transferCoeff;
            globalGameState.inkLevels[thisIndex] -= inkDifference * transferCoeff;
        }
        globalGameState.fingerInkLevel *= (1 - lossCoeff);
        globalGameState.inkLevels[thisIndex] *- (1 - lossCoeff);
    } else {
        if(globalGameState.otherFingerInkLevel >= thisInkLevel) {
            globalGameState.otherFingerInkLevel -= inkDifference * transferCoeff;
            globalGameState.inkLevels[thisIndex] += inkDifference * transferCoeff;
        } else {
            globalGameState.otherFingerInkLevel += inkDifference * transferCoeff;
            globalGameState.inkLevels[thisIndex] -= inkDifference * transferCoeff;
        }
        globalGameState.otherFingerInkLevel *= (1 - lossCoeff);
        globalGameState.inkLevels[thisIndex] *- (1 - lossCoeff);
    }
}

function showTheFollowingDay() {
    const theFollowingDay = document.getElementsByClassName('the-following-day')[0];
    theFollowingDay.style.display = 'flex';
    setTimeout(() => {
        theFollowingDay.style.display = 'none';
    }, theFollowingDayMillis);
}

function doSomeoneEntersCode() {
    showTheFollowingDay();
    globalGameState.otherFingerInkLevel = 0;
    for(const digit of globalGameState.correctCode) {
        doUvTransfer(digit, "other");
    }
    doUvTransfer("#", "other");
}

function win(){
    const root = document.querySelector(":root");
    root.style.setProperty("--clr-lightbar-current", "green");
    setTimeout(() => {
        root.style.setProperty("--clr-lightbar-current", "var(--clr-lightbar-default)")
    }, winLightbarMillis);
}

document.addEventListener("DOMContentLoaded", () => {
    const pinpad = document.getElementsByClassName('pinpad')[0];
    const buttonContainer = pinpad.getElementsByClassName('pinpad__button-container')[0];

    // Populate pinpad

    for(const row of pinpadKeys) {
        const buttons = [];
        const buttonLabels = [];

        for(const btn of row) {
            const btnElem = document.createElement("div");
            btnElem.ariaRoleDescription = "button";
            btnElem.classList = ["pinpad__button"];
            btnElem.id = `pinpad-button-${btn}`;
            btnElem.setAttribute('data-button', btn);
            
            const uvElem = document.createElement("img");
            uvElem.src = "uv.png";
            uvElem.id = `uv-${btn}`;
            uvElem.style.opacity = 0;
            btnElem.appendChild(uvElem);

            const lblElem = document.createElement("label");
            lblElem.innerText = btn;
            lblElem.htmlFor = btnElem.id;
            lblElem.classList = ["pinpad__button-label"];
            
            buttons.push(btnElem);
            buttonLabels.push(lblElem);
        }

        buttonLabels.forEach((elem) => {buttonContainer.appendChild(elem)})
        buttons.forEach((elem) => {buttonContainer.appendChild(elem)})
    }

    // Tool Buttons

    for(const elem of document.getElementsByClassName('tool-tile')) {
        if(!elem.getAttribute("data-tool")) continue; // Actions share the same class but not this data attribute
        elem.addEventListener("click", (event) => {
            globalGameState.selectedTool = event.currentTarget.getAttribute("data-tool") ?? "none";
            updateCursor();
        })
    }
    
    // Action Buttons

    for(const elem of document.getElementsByClassName('tool-tile')) {
        if(!elem.getAttribute("data-action")) continue; // Tools share the same class but not this data attribute
        elem.addEventListener("click", (event) => {
            if(globalGameState.wait) return false;
            globalGameState.wait = true;
            const action = event.currentTarget.getAttribute("data-action");
            switch (action) {
                case "wipeAll":
                    globalGameState.inkLevels = Array(12).fill(0);
                    globalGameState.fingerInkLevel = 0;
                break;
                case "inkAll":
                    globalGameState.inkLevels = Array(12).fill(1);
                break;
                case "toggleUv":
                    globalGameState.uvOn = !globalGameState.uvOn;
                    event.currentTarget.getElementsByTagName('span')[0].innerText = `Turn UV Light ${globalGameState.uvOn ? "Off" : "On"}`;
                    event.currentTarget.getElementsByTagName('img')[0].src = globalGameState.uvOn ? "uv_light_off.png" : "uv_light_on.png";
                break;
                case "waitCodeEntered":
                    doSomeoneEntersCode();
                break;
                default: console.warn(`Dropped unknown action ${action}`); break;
            }
            globalGameState.wait = false;
            updateUv();
        })
    }


    // Pinpad button click handler

    for(const elem of buttonContainer.getElementsByClassName('pinpad__button')) {
        elem.addEventListener("click", (event) => {
            if(globalGameState.wait) return false;

            switch(globalGameState.selectedTool) {
                case "finger": 
                    const realTarget = event.currentTarget;
                    // Button press animation
                    globalGameState.wait = true;
                    realTarget.classList.add("pinpad__button_pressed")
                    setTimeout(() => {
                        realTarget.classList.remove("pinpad__button_pressed");
                        globalGameState.wait = false;
                    }, buttonPressMillis);
                    // Code entry
                    if(realTarget.getAttribute("data-button") == "#") {
                        if(globalGameState.correctCode == globalGameState.enteredCode) {
                            win();
                        }
                        globalGameState.enteredCode = "";
                    } else {
                        globalGameState.enteredCode += realTarget.getAttribute("data-button");
                    }
                    // UV ink transfer
                    doUvTransfer(realTarget.getAttribute("data-button"));
                break;
                case "inkOne":
                    globalGameState.inkLevels[buttonNameToIndex(event.currentTarget.getAttribute("data-button"))] = 1;
                break;
                case "wipeOne":
                    globalGameState.inkLevels[buttonNameToIndex(event.currentTarget.getAttribute("data-button"))] = 0;
                break;
                case "none": break;
                default: console.warn(`Dropped input with unknown tool ${globalGameState.selectedTool}`); break;
            }
            updateUv();
        });
    }

    resetCode();

})
