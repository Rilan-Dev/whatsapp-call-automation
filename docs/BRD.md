# Business Requirements Document

## WhatsApp Message & Phone Call Automation System

**Version 1** — Scheduled messaging, calling and payment-linked automation

| Document detail | Information |
| --- | --- |
| Document title | Business Requirements Document: WhatsApp & Phone Call Automation System |
| Product version | Version 1 |
| Document status | Draft for review |
| Date | 20 November 2026 |
| Prepared by | Abu Thagir |

> **Note on this document:** The requirements below follow the original written brief. Diagrams and explanation flows have been added to make each process easier to understand. Anything added that was not in the original brief is marked clearly in Section 9 (Items to Confirm), and the original brief is reproduced word for word in [Appendix A](#appendix-a-original-brief-unchanged).
>
> This Markdown version mirrors the original Word document `BRD_WhatsApp_Call_Automation_System.docx`. The seven process figures are redrawn as Mermaid diagrams so they render natively on GitHub; the original PNG figures are embedded in the Word document.

---

## 1. Introduction and Purpose

This document describes the business requirements for Version 1 of an automation system. The system automates WhatsApp messages and phone calls to a business owner's customers at fixed scheduled times.

A business owner (our client) who runs a membership or subscription-based business can use the system to message his customers and to call them with his own recorded voice. The system works as a separate platform. It collects his customers' data through a payment flow, so the owner does not need to build his own payment form.

### 1.1 Summary of the System

- Sends WhatsApp messages automatically at a scheduled date and time.
- Places phone calls automatically at the scheduled time, plays the owner's recorded voice, and ends the call automatically.
- Automatically creates a payment form and a shareable link from the owner's payment provider API key.
- Lets the owner create subscription cards that members choose from on the form.
- Sends automated messages based on each member's payment status: pending, confirmed or cancelled.
- Lets the owner download monthly data, and sends that data automatically to his WhatsApp and email.

## 2. Business Objectives

- Allow a business owner to communicate with his customers automatically, using WhatsApp messages and phone calls, at fixed scheduled times.
- Remove the need for the owner to build or manage a separate payment form: it is created automatically from his payment provider API key.
- Follow up on pending payments automatically, and confirm completed payments and cancellations without manual work.
- Give the owner his customer and payment data every month, delivered automatically to his WhatsApp and email.

## 3. Stakeholders and Users

| Stakeholder | Role in the system |
| --- | --- |
| Platform owner | Owns and operates the automation platform; sets platform pricing, including the fixed extra amount for a 4th subscription card. |
| Business owner (our client) | Uses the platform: pastes the payment API key, creates subscription cards, uploads recorded voice, creates schedules and receives monthly data. |
| Members (the owner's customers) | Open the payment form link, choose a subscription card, make payments, and receive automated WhatsApp messages and phone calls. |
| Payment provider | Third-party service whose API key the owner provides; processes the members' payments. |

## 4. System Overview

The platform sits between the business owner, his members and the external services. The owner provides his payment API key, schedules and recorded voice. The platform then creates the form, collects member and payment data, sends messages and calls, and delivers monthly data back to the owner.

```mermaid
flowchart TB
    BO["Business Owner (our client)"]

    subgraph PLAT["Automation Platform"]
        F["Payment form and link"]
        C["Subscription cards"]
        S["Scheduler"]
        D["Member and payment data store"]
        E["Monthly data export"]
    end

    PP["Payment provider"]
    M["Members (the owner's customers)"]

    BO -->|"pastes API key"| F
    BO -->|"creates cards"| C
    BO -->|"sets schedules, uploads recorded voice"| S
    F -->|"shareable form link"| M
    C -->|"cards shown on form"| M
    M -->|"pays"| PP
    PP -->|"payment result"| D
    S -->|"WhatsApp messages and phone calls at scheduled times"| M
    D --> E
    E -->|"monthly data to WhatsApp and email"| BO
```

**Figure 1: System overview and main modules**

**How to read Figure 1**

1. The business owner gives the platform his payment API key, his schedules and his recorded voice.
2. The platform uses these to build the payment form, manage subscription cards and run the scheduler.
3. Members use the form; the platform sends them WhatsApp messages and phone calls.
4. At the end of each month the platform sends the owner's data to his WhatsApp and email.

## 5. Scope

### 5.1 In Scope (Version 1)

- Automatic payment form and shareable link, created from the owner's payment provider API key.
- Subscription cards: up to 3 cards, with a 4th card available for an additional fixed amount.
- Scheduling of WhatsApp messages and phone calls by date, by time or by payment category.
- Automated messages for pending, confirmed and cancelled payment categories.
- Automated phone calls that play the owner's recorded voice and then disconnect.
- Monthly data download and automatic delivery to the owner's WhatsApp and email.

## 6. Functional Requirements

Each requirement below is followed by a diagram and a short explanation of the flow.

### 6.1 Automatic Payment Form and Link (FR-1)

The platform collects the owner's customer data through the payment flow. To do this, the system creates an automatic form with the fields needed for the payment flow.

| ID | Requirement |
| --- | --- |
| FR-1.1 | The business owner can paste his payment provider API key into the platform. |
| FR-1.2 | The system automatically creates a form with the fields required for the payment flow. |
| FR-1.3 | The system creates a link for the form. When anyone clicks the link, it redirects to the form. |
| FR-1.4 | The platform receives the members' customer data through the payment flow. |

```mermaid
flowchart TD
    subgraph SETUP["Setup (steps 1 to 3)"]
        S1["1. Owner pastes payment provider API key"] --> S2["2. System builds the form"]
        S2 --> S3["3. System gives the owner a link"]
    end
    subgraph MEMBER["Member experience (steps 4 to 7)"]
        M1["4. Owner shares the link"] --> M2["5. Member clicks the link"]
        M2 --> M3["6. Form opens: member chooses a subscription card and pays"]
        M3 --> M4["7. Platform stores the member's details"]
    end
    S3 --> M1
```

**Figure 2: Payment form and link flow**

**Explanation of the flow**

- **Setup (steps 1 to 3):** the owner pastes his payment provider API key once. The system then builds the form and gives the owner a link.
- **Member experience (steps 4 to 7):** the owner shares the link. A member clicks it, the form opens, the member chooses a subscription card and completes the payment, and the platform stores the member's details.

### 6.2 Subscription Cards (FR-2)

Members choose their payment subscription amount on the form. The subscription cards are created by the business owner and are shown on the form.

| ID | Requirement |
| --- | --- |
| FR-2.1 | The business owner can create subscription cards, each with a subscription amount. |
| FR-2.2 | The cards created by the owner are shown on the form, and members choose one. |
| FR-2.3 | The owner can create up to 3 cards as standard. |
| FR-2.4 | If the owner wants a 4th card, he pays an additional fixed (minimum) amount, which the platform owner sets. |

```mermaid
flowchart TD
    A["Owner creates subscription cards"] --> B{"How many cards?"}
    B -->|"1 to 3 cards"| C["Included as standard"]
    B -->|"4th card"| D["Owner pays additional fixed amount (set by the platform owner)"]
    C --> E["All cards appear on the member form"]
    D --> E
    E --> F["Members choose one card and pay"]
```

**Figure 3: Subscription cards and the 4th-card rule**

**Explanation of the flow**

The owner creates his cards. Up to 3 are included. A 4th card is possible, but only after the owner pays the additional fixed amount. All cards appear on the member form for selection.

### 6.3 Scheduling for Messages and Calls (FR-3)

The system has scheduling for both WhatsApp messages and phone calls. When creating a schedule, the owner first chooses one of three types: date, time or payment category.

| ID | Requirement |
| --- | --- |
| FR-3.1 | The owner can schedule WhatsApp messages and phone calls. |
| FR-3.2 | When creating a schedule, the system asks the owner to choose one of three types: (1) Date, (2) Time, (3) Payment category. |
| FR-3.3 | Date: the owner selects a specific date and also selects the time, and the message is sent on that date at that time. |
| FR-3.4 | Time: the owner sets a fixed time, used for sending a daily message at that scheduled time. |
| FR-3.5 | Payment category: the owner chooses a category: pending, confirmed or cancelled (see Section 6.4). |

```mermaid
flowchart TD
    A["Owner creates a schedule"] --> B{"Choose schedule type"}
    B -->|"1. Date"| C["One-time message: pick a specific date and time"]
    B -->|"2. Time"| D["Daily message: one fixed time, sent every day"]
    B -->|"3. Payment category"| E["Message tied to payment status: pending, confirmed or cancelled"]
    C --> F["Message or call sent automatically"]
    D --> F
    E --> F
```

**Figure 4: Schedule types**

**Explanation of the flow**

- **Date:** for a one-time message. The owner picks the day and the time, and it is sent once.
- **Time:** for a daily message. The owner picks one fixed time, and it is sent every day at that time.
- **Payment category:** for messages tied to a member's payment status. The owner picks pending, confirmed or cancelled.

### 6.4 Payment Category Automation (FR-4)

The third schedule type asks the owner to choose a category: pending, confirmed or cancelled. Each category triggers its own automated message to the owner's customer.

| ID | Category | Requirement |
| --- | --- | --- |
| FR-4.1 | Pending | A member enters his user data and sees the amount but does not pay. Using the member's details, the system sends an automation with a link telling him to pay before filling the slots, or a custom message written by the owner for pending payments. |
| FR-4.2 | Confirmed | The system sends a confirmation message to the member. |
| FR-4.3 | Cancelled | Cancellations are rare but supported. When a member cancels his membership, the system sends an automated cancellation confirmation message and an appreciation (thank-you) message for using the service until the cancellation. |

```mermaid
flowchart TD
    M["Member enters user data and sees the amount"] --> P{"Did the member pay?"}
    P -->|"No - pending"| R["System sends reminder with payment link, or the owner's custom pending message"]
    P -->|"Yes - confirmed"| CF["System sends a confirmation message"]
    M -.->|"membership cancelled"| X["Cancelled"]
    X --> X1["System sends cancellation confirmation message"]
    X1 --> X2["System sends appreciation (thank-you) message"]
```

**Figure 5: Payment category automation**

**Explanation of the flow**

- **Pending:** the member started but did not pay, so the system reminds him with a payment link or the owner's custom message.
- **Confirmed:** the member paid, so the system confirms it.
- **Cancelled:** the member left, so the system confirms the cancellation and thanks him.

### 6.5 Automated Phone Calls (FR-5)

If the business owner wants to call his customers, the system places the call with his recorded voice at the scheduled time.

| ID | Requirement |
| --- | --- |
| FR-5.1 | The owner can provide a recorded voice for the call. |
| FR-5.2 | At the scheduled time, the system calls the member and plays the recorded voice. |
| FR-5.3 | After the recording plays, the system cuts the call automatically. |

```mermaid
flowchart LR
    A["Owner saves the schedule with recorded voice"] --> B["System waits for the scheduled time"]
    B --> C["System calls the member"]
    C --> D["Plays the owner's recorded voice"]
    D --> E["System cuts the call automatically"]
```

**Figure 6: Automated phone call flow**

**Explanation of the flow**

Once the owner saves the schedule, no manual step is needed. The system waits for the scheduled time, calls the member, plays the recorded voice and ends the call.

### 6.6 Monthly Data Download and Delivery (FR-6)

The owner receives the payments and member details every month.

| ID | Requirement |
| --- | --- |
| FR-6.1 | The owner can download his payment and member details data monthly. |
| FR-6.2 | The system automatically sends that data to the owner's WhatsApp. |
| FR-6.3 | The system automatically sends that data to the owner's email. |

```mermaid
flowchart LR
    A["Month ends"] --> B["Platform compiles payments and member details"]
    B --> C["Owner can download the data"]
    B --> D["Auto-sent to owner's WhatsApp"]
    B --> E["Auto-sent to owner's email"]
```

**Figure 7: Monthly data export flow**

**Explanation of the flow**

When the month ends, the platform compiles the payments and member details. The owner can download them, and the same data is sent to his WhatsApp and email automatically.

## 7. Requirements Summary

| ID | Requirement area | Short description |
| --- | --- | --- |
| FR-1 | Payment form and link | Auto-create the form and link from the owner's payment provider API key |
| FR-2 | Subscription cards | Up to 3 cards; 4th card for an additional fixed amount |
| FR-3 | Scheduling | Schedule messages and calls by date, time or payment category |
| FR-4 | Payment category automation | Automated messages for pending, confirmed and cancelled |
| FR-5 | Automated phone calls | Call at the scheduled time, play recorded voice, cut call automatically |
| FR-6 | Monthly data | Monthly download; auto-send to WhatsApp and email |

## 8. End-to-End Process Summary

Putting the sections together, the complete journey for one business owner is:

1. The owner pastes his payment provider API key, and the system creates the payment form and link.
2. The owner creates up to 3 subscription cards (a 4th for an additional fixed amount).
3. The owner shares the link. Members open the form, choose a card and pay, and the platform stores their data.
4. The owner creates schedules by date, time or payment category, for WhatsApp messages and phone calls.
5. The system sends messages and calls automatically, including pending, confirmed and cancelled messages.
6. Every month, the owner downloads his data, and it is also sent to his WhatsApp and email.

## 9. Items to Confirm

These points were not covered in the original brief. They are listed so they can be decided before development. They do not change any requirement above.

| # | Item to confirm |
| --- | --- |
| 1 | The exact additional fixed amount for the 4th subscription card. |
| 2 | Which payment providers are supported by the API key feature. |
| 3 | Which services will be used to send WhatsApp messages and place phone calls. |
| 4 | How often the pending-payment reminder is sent, and whether it repeats. |
| 5 | Time zone to use for scheduled dates and times. |
| 6 | Customer permission (opt-in) requirements for WhatsApp messages and phone calls. |
| 7 | How the platform detects that a member has cancelled his membership. |

## Appendix A: Original Brief (Unchanged)

The original written brief is reproduced below exactly as provided, for comparison.

> version 1 automation system:
>
> a system that automate WhatsApp message and phone call through the fixed scheduled time
>
> this system works like if a client has a business in his business he want to sends a message for his clients and send a phone call with his recorded voice with a scheduled timing it would call and play the recorded voice and automatically cut the call and it was a separate platform so our system gets his costomers data in the payment flow so we need to create a automatic form with fields for the payments flow so our automation clients paste his payment provided api key it creates a form and create a link if anyone click that link it redirects to the form in that form our clients members choose his payment subscription amount that will created by our clients and it shows on his clients and he will create upto 3 cards if he wants 4 cards he will pay minimum amount something i fix that amount and that payments and his details he will download the data monthly and automatically sends that data to his whats app and email and we have the scheduling for message and calls and we schedule that with date/time/payment category , in schedule it ask first 3 types to choose 1st one is date , 2nd is time, 3rd is payment type using this type if he select he will which only date he will send the message and choose the time also to send the message and 2nd one is time it was for sending a daily message for a scheduled fixed time and 3rd one is asks a category to choose it was for (pending/ confirmed / cancelled) in pending his clients enters his user data and see the amount and didn't pay it using his user details it would send a automation with link to tell him to pay before filling the slots or custom message to tell him to send to his clients for pending payment and confirmed it sends a confirmation message to the clients and cancelled mostly no one cancelles but it will use sometime if anyone is cancel his membership it sends a automation message to send a confirmation message and a appreciation message to his clients use his software until before cancel his subscription and send a thankyou
