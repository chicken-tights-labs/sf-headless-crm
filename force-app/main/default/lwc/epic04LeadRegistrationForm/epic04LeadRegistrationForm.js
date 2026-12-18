import { LightningElement, track, wire } from "lwc";
import createLead from "@salesforce/apex/EPIC04_LeadRegistration_Controller.createLead";
import getActiveLocations from "@salesforce/apex/EPIC04_LeadRegistration_Controller.getActiveLocations";

export const MSG_NO_LOCATIONS =
  "No active gym locations found. Ask an admin to add one.";
export const MSG_LOCATIONS_FAILED =
  "Could not load gym locations. Refresh the page and try again.";
export const MSG_UNKNOWN_ERROR = "Unknown error";

function messagesFromFieldErrors(fieldErrors) {
  if (!fieldErrors || typeof fieldErrors !== "object") {
    return [];
  }
  return Object.values(fieldErrors)
    .flat()
    .map((entry) => entry && entry.message)
    .filter(Boolean);
}

function messagesFromList(errors) {
  if (!Array.isArray(errors)) {
    return [];
  }
  return errors.map((entry) => entry && entry.message).filter(Boolean);
}

export function reduceLeadError(error) {
  if (!error) {
    return MSG_UNKNOWN_ERROR;
  }
  if (Array.isArray(error.body)) {
    const messages = messagesFromList(error.body);
    return messages.length ? messages.join(", ") : MSG_UNKNOWN_ERROR;
  }

  const body = error.body;
  if (body) {
    const output = body.output || {};
    const fieldMessages = [
      ...messagesFromFieldErrors(output.fieldErrors),
      ...messagesFromFieldErrors(body.fieldErrors)
    ];
    if (fieldMessages.length) {
      return fieldMessages.join(", ");
    }

    const pageMessages = [
      ...messagesFromList(output.errors),
      ...messagesFromList(body.pageErrors)
    ];
    if (pageMessages.length) {
      return pageMessages.join(", ");
    }

    if (typeof body.message === "string" && body.message) {
      return body.message;
    }
  }

  return error.message || MSG_UNKNOWN_ERROR;
}

export default class Epic04LeadRegistrationForm extends LightningElement {
  @track firstName = "";
  @track lastName = "";
  @track phone = "";
  @track email = "";
  @track franchiseLocationId = "";
  @track message = "";
  @track error;
  @track locationOptions = [];
  @track locationsError;

  @wire(getActiveLocations)
  wiredLocations({ data, error }) {
    if (data) {
      this.locationOptions = data.map((location) => ({
        label: location.Name,
        value: location.Id
      }));
      this.locationsError = data.length ? undefined : MSG_NO_LOCATIONS;
    } else if (error) {
      this.locationOptions = [];
      this.locationsError = MSG_LOCATIONS_FAILED;
    }
  }

  handleFirstNameChange(event) {
    this.firstName = event.target.value;
  }

  handleLastNameChange(event) {
    this.lastName = event.target.value;
  }

  handlePhoneChange(event) {
    this.phone = event.target.value;
  }

  handleEmailChange(event) {
    this.email = event.target.value;
  }

  handleFranchiseLocationChange(event) {
    this.franchiseLocationId = event.detail.value;
  }

  handleRegisterLead() {
    this.error = undefined;
    this.message = "";

    createLead({
      firstName: this.firstName,
      lastName: this.lastName,
      phone: this.phone,
      email: this.email,
      franchiseLocationId: this.franchiseLocationId
    })
      .then((result) => {
        this.message = "Lead registered successfully! Lead ID: " + result;
        // Location stays selected: front desk registers walk-ins for their own gym.
        this.firstName = "";
        this.lastName = "";
        this.phone = "";
        this.email = "";
      })
      .catch((error) => {
        this.error = reduceLeadError(error);
      });
  }
}
