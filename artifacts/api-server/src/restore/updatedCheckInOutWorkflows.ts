export type UpdatedWorkflowDefinition = {
  title: string;
  category: string;
  owner: string;
  description: string;
  steps: string[];
};

export const UPDATED_CHECK_IN_OUT_WORKFLOWS: UpdatedWorkflowDefinition[] = [
  {
    title: "New Customer Check-In Workflow",
    category: "Customer Check-In",
    owner: "Service Advisor",
    description:
      "Use this workflow when a customer is new to O'Bryan Auto Repair & Tires.",
    steps: [
      'Greet the customer: “Welcome to O’Bryan Auto Repair, how may I help you?”',
      "Start a repair order for the new customer. Document the customer’s concerns and build out the repair order.",
      "Get the keys from the customer, perform a vehicle walkaround, and record the license plate, VIN, and mileage.",
      "Review the repair order with the customer and obtain authorization before service begins.",
      "Walk the customer through the company history board and explain how O’Bryan performs inspections.",
      "Create the service clipboard for the job and prepare the key magnet.",
      "Dispatch according to waiter or drop-off status, then hang the keys with the magnet on the workflow board.",
    ],
  },
  {
    title: "Existing Customer Check-In Workflow",
    category: "Customer Check-In",
    owner: "Service Advisor",
    description:
      "Use this workflow when an existing O'Bryan customer checks in a vehicle.",
    steps: [
      'Greet the customer: “Welcome to O’Bryan Auto Repair, how may I help you?”',
      "Start a repair order for the vehicle, perform a vehicle walkaround, and record mileage.",
      "Document the customer’s concerns and build out the repair order.",
      "Review the repair order with the customer and obtain authorization before service begins.",
      "Walk the customer through the vehicle history board and explain how O’Bryan performs inspections.",
      "Create the service clipboard for the job and prepare the key magnet.",
      "Dispatch according to waiter or drop-off status, then hang the keys with the magnet on the workflow board.",
    ],
  },
  {
    title: "General Vehicle Inspection Workflow",
    category: "Vehicle Inspection",
    owner: "Technician",
    description:
      "Updated inspection workflow for general-service vehicles. Tow-ins and breakdowns use separate triage procedures.",
    steps: [
      "Perform the walkaround inspection: check exterior body and paint, complete a multi-point visual check, verify light operation, and inspect mirrors and glass.",
      "Check the interior and controls: assess cabin wear, dashboard warning lights, pedals and lever functions, and accessory operation.",
      "Document the engine bay with clear photos. Visually check oil, coolant, and brake-fluid levels, and inspect belts and hoses.",
      "When the Hunter-rack quick check is added, pull onto the alignment rack and complete: a quick alignment check for toe/camber, an OBD-II vehicle-code scan, and a battery load-and-voltage health check.",
      "Complete the undercar and chassis inspection: lifted visual check, brakes including pads/rotors/lines, suspension including shocks/struts/links, exhaust and fuel system, and frame integrity.",
      "Complete the 10-minute Show and Sell with the customer under the vehicle: show worn or flagged components firsthand, review inspection findings and photos, recommend needed services, and prioritize repairs.",
    ],
  },
  {
    title: "Repair Approval, Quality Control & Close-Out Workflow",
    category: "Service Workflow",
    owner: "Service Department",
    description:
      "Move an approved repair from customer authorization through parts, repair, quality control, payment, and delivery.",
    steps: [
      "Customer approval and authorization: the advisor reviews the estimate and recommended repairs with the customer. The customer authorizes the work before repairs begin, and the approved repair order is released to the shop.",
      "Parts ordered: authorized repairs move to the parts department. The parts specialist orders or stages all required parts and verifies correct fitment before the job is scheduled.",
      "Repair performed: the vehicle moves into repair with the assigned technician. Complete authorized work according to repair-order specifications and communicate progress or additional findings to the advisor.",
      "Quality control: complete a final quality-control inspection, verify the work against the authorized repair order, and clear the vehicle for delivery.",
      "Payment and close-out: review completed work and the final invoice with the customer, process payment and close the balance, finalize and archive the repair order, and deliver the vehicle.",
    ],
  },
  {
    title: "Declined Services & Service Close-Out Workflow",
    category: "Service Close-Out",
    owner: "Service Department",
    description:
      "Document declined or deferred work clearly, reconcile the final repair order, obtain customer acknowledgment, and retain the record.",
    steps: [
      'Technician inspection and verification: perform the scheduled service and multi-point or digital vehicle inspection. Document all recommended or declined services with specific components and condition, including degradation, moisture levels, or wear thresholds. Verify completed work and label every unperformed recommendation “Declined by Customer” or “Deferred.”',
      "Service-advisor verification and repair-order categorization: audit technician notes for accuracy and clarity. Separate completed services from declined or deferred services. Reconcile pricing so completed work reflects accurate labor and parts pricing and future-work estimates are provided.",
      "Close-out paperwork preparation: generate the primary close-out invoice showing completed work and the total balance due. Attach the standardized Declined Service Form listing each deferred item with the technician’s observed condition. Include relevant shop or vendor reference sheets, such as BG product notes, when they explain service urgency.",
      "Customer review, sign-off, and archiving: review completed work, declined recommendations, and operational or warranty risks with the customer. Obtain the customer’s signature on the Declined Service Acknowledgment and store the signed paperwork in the permanent repair-order file for future follow-up.",
    ],
  },
  {
    title: "Service Call Check-In Workflow (Phone)",
    category: "Roadside Service",
    owner: "Service Advisor",
    description:
      "Check in a general roadside-service call by phone and dispatch it to the next available roadside technician.",
    steps: [
      'Answer and greet the caller: “Thank you for calling O’Bryan Auto Repair, how may I help you?”',
      "Get vehicle information and start the repair order. No walkaround is performed and no keys are collected. Get the VIN when it is a truck, and document the customer’s concerns.",
      "Ask where the service call is located and record the customer’s exact or rough location.",
      "Add the canned service-call job by city or rough location and complete every field on the canned job.",
      "Request pictures unless the call is for tires. Send a text from Tekmetric to Dispatch or the driver so pictures can be returned.",
      "Estimate the time of arrival to the service-call location and communicate the ETA to the customer.",
      "Create the service clipboard for the roadside call and prepare the magnet.",
      "Dispatch the call to the next available roadside technician, who then heads to the service-call location.",
    ],
  },
  {
    title: "Service Call On-Location Updates & Close-Out Workflow",
    category: "Roadside Service",
    owner: "Service Department",
    description:
      "Update the advisor and customer when a roadside technician arrives, then follow the correct close-out branch for ordinary or Penske service calls.",
    steps: [
      "On location: the technician safely takes a selfie with the unit, states that they are on location, and records the time.",
      "The service advisor receives the on-location selfie and time.",
      "The advisor updates the customer by text or email.",
      "Within 30 minutes of arrival, send the findings and state what is required to repair or diagnose the unit.",
      "For all other service calls, the technician builds the estimate for the required repair.",
      "For all other service calls, the advisor reviews the estimate, calls the customer for approval, and waits for approval before continuing.",
      "For all other service calls, acquire parts through the parts run or courier and update the technician. If the parts come over the counter, the technician begins repairs so work is ready when parts arrive.",
      "For all other service calls, complete and document the repair, enter notes and pictures, and send the RoadSync payment link.",
      "For Penske service calls, update the technician to continue after the findings are reported.",
      "For Penske service calls, the technician continues unless a tow is required or the repair time will be extended.",
      "For Penske service calls, complete the repair successfully and make sure the repair is fully documented.",
      "For Penske service calls, send roll time with what had to be repaired and clear the call. Penske is a charge account.",
    ],
  },
  {
    title: "AutoIntegrate In-Shop Repair Check-In Workflow",
    category: "Fleet Accounts",
    owner: "Service Advisor",
    description:
      "Check in an AutoIntegrate fleet customer for an in-shop repair and create matching records in the shop system and AutoIntegrate.",
    steps: [
      'Greet the customer: “Welcome to O’Bryan Auto Repair, how may I help you?”',
      "Search for the existing AutoIntegrate customer by Fleetio/name, Enterprise/name, or Element/name. Confirm the correct fleet account before proceeding.",
      "Get the keys for the in-shop repair, perform a vehicle walkaround, and record the license plate, VIN, and mileage.",
      "Get vehicle information, document repair details and concerns, and start the repair order.",
      "Add the canned AutoIntegrate in-shop repair job and complete every field, including the account.",
      "Create the service clipboard for the in-shop repair and prepare the magnet.",
      "Dispatch to the next available in-shop technician and schedule the vehicle into a service bay for repair.",
      "Enter the new repair order into AutoIntegrate, beginning with the VIN and mileage, and verify the vehicle and fleet-account details.",
      "Build the initial estimate in AutoIntegrate and apply a 50% markup.",
    ],
  },
  {
    title: "AutoIntegrate Repair Approval, Delivery & Charge Close-Out Workflow",
    category: "Fleet Accounts",
    owner: "Service Department",
    description:
      "Process an AutoIntegrate repair from additional findings through fleet approval, repair, delivery, final invoice matching, and accounts receivable.",
    steps: [
      "Review all additional repairs found during service. AutoIntegrate clients are charge accounts and do not wait for payment.",
      "Recreate every repair found in Tekmetric and apply a 50% markup.",
      "Build the marked-up repairs in AutoIntegrate and submit the estimate to the fleet for approval.",
      "When appropriate, have the driver add pressure to the fleet to help expedite approval.",
      "Wait for the fleet to approve the repairs in AutoIntegrate. Once approved, work is authorized.",
      "The technician performs all approved repairs and completes the work according to the authorized repair order.",
      "Complete a quality-control inspection, verify the repairs, and check the work against the approved repair order.",
      "After approval, repair, and quality control are complete, deliver the vehicle.",
      "Submit the final invoice for payment, make sure the AutoIntegrate and Tekmetric invoices match exactly, and send the account to accounts receivable.",
    ],
  },
  {
    title: "National Account Tires Check-In Workflow (Phone)",
    category: "Fleet Accounts",
    owner: "Service Advisor",
    description:
      "Check in a Michelin or Goodyear national-account tire service call by phone and dispatch it to a roadside technician.",
    steps: [
      'Answer and greet the caller: “Thank you for calling O’Bryan Auto Repair, how may I help you?”',
      "Search for the existing national account by Michelin/name or Goodyear/name and confirm the correct national account before proceeding.",
      "Get vehicle information and start the repair order. No walkaround is performed and no keys are collected. Get the VIN when it is a truck and document tire details and concerns.",
      "Ask where the service call is located and record the customer’s exact or rough location.",
      "Add the canned national-account tire service-call job by city or rough location and complete every field, including the account.",
      "Estimate the time of arrival and communicate it to the customer. Pictures are not required at check-in because this is a tire call.",
      "Create the service clipboard for the tire call and prepare the magnet.",
      "Dispatch to the next available roadside technician, who then heads to the service-call location.",
    ],
  },
  {
    title: "National Account Tire Close-Out Workflow",
    category: "Fleet Accounts",
    owner: "Service Department",
    description:
      "Close out a national-account tire job with required pictures, purchase order, delivery receipt, and charge-account processing.",
    steps: [
      "Complete the tire job and capture all required pictures: tires off, tires on, tire brand, tread depth, and cause of failure.",
      "Request the purchase-order number from the fleet and confirm the PO before close-out.",
      "Process the delivery receipt through Michelin or Goodyear.",
      "Charge the account without making the driver wait for payment. Every national-account tire job is a charge-account job.",
    ],
  },
  {
    title: "Mobile Preventive Maintenance Services Workflow",
    category: "Preventive Maintenance",
    owner: "Service Department",
    description:
      "Process a mobile preventive-maintenance request from intake through on-site inspection, invoicing, defect estimate, approval, and repair scheduling.",
    steps: [
      "Receive the mobile preventive-maintenance request by email. Log the service details and vehicle information. A reference number is required to start the repair order.",
      "Confirm the service-appointment time with the customer and schedule the visit for the Penske location.",
      "The technician prepares the repair order and inspection form, then loads the tools and service equipment required for the mobile visit.",
      "The technician travels to the customer’s location with the on-site work orders ready.",
      "Perform the scheduled preventive maintenance and complete the full on-site vehicle inspection.",
      "Return to the shop after the visit and complete an estimate for any defects found.",
      "The advisor finalizes the preventive-maintenance or inspection invoice and notes the defects. Send the preventive-maintenance invoice and the separate repair proposal for payment and review. For Penske communications, send an invoice rather than an estimate.",
      "Wait for customer approval of the repair work. Once approved, schedule the repair service.",
    ],
  },
  {
    title: "Penske Fleet Maintenance Approved Repair Follow-Up Workflow",
    category: "Fleet Accounts",
    owner: "Service Department",
    description:
      "Follow an approved Penske Fleet Maintenance repair from authorization through parts, scheduling, field repair, photo quality control, invoicing, and accounts receivable.",
    steps: [
      "Penske Fleet Maintenance approves the sent-in repair invoice. Once approved, the repair work is authorized to proceed.",
      "Order all parts required for the approved repair, then stage and verify the parts for correct fitment.",
      "Contact the fleet to schedule a time for the repairs and coordinate the technician’s visit to the fleet location.",
      "The technician drives to the scheduled fleet location and arrives with the tools and required parts.",
      "Perform the approved repairs on location and complete all authorized work.",
      "Send pictures of the completed repairs for quality control. Penske Fleet Maintenance reviews the repair photos before release.",
      "Once quality control approves, the technician can roll. Penske is a charge account.",
      "Send the final invoice, including any revisions, to Penske Fleet Maintenance for payment, then route the invoice to accounts receivable. Penske emails always receive an invoice, never an estimate.",
    ],
  },
];