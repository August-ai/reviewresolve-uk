"""Render the original review, evidence and pricing diagrams for the blog."""

import json
import math
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "blog" / "media"
NAVY = "#162e45"
BLUE = "#1b54ac"
SOFT = "#e5eff9"
RULE = "#ccdcec"
WHITE = "#ffffff"
MUTED = "#4c6378"
GOLD = "#edaa43"
RUST = "#982f39"


def font(size, bold=False):
    paths = [
        Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts" / ("segoeuib.ttf" if bold else "segoeui.ttf"),
        Path("/usr/share/fonts/truetype/dejavu") / ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"),
    ]
    return ImageFont.truetype(str(next(path for path in paths if path.is_file())), size)


def label(draw, location, value, size=27, fill=NAVY, bold=False):
    draw.text(location, value, fill=fill, font=font(size, bold))


def multiline(draw, x, y, value, size, max_width, fill, bold=False):
    face = font(size, bold)
    lines = [""]
    for word in value.split():
        candidate = (lines[-1] + " " + word).strip()
        if lines[-1] and face.getlength(candidate) > max_width:
            lines.append(word)
        else:
            lines[-1] = candidate
    for line in lines:
        draw.text((x, y), line, fill=fill, font=face)
        y += int(size * 1.19)
    return y


def stars(draw, x, y, n):
    for index in range(5):
        cx = x + 35 * index
        points = []
        for vertex in range(10):
            angle = vertex * math.pi / 5 - math.pi / 2
            radius = 14 if vertex % 2 == 0 else 6
            points.append((cx + radius * math.cos(angle), y + radius * math.sin(angle)))
        draw.polygon(points, fill=GOLD if index < n else "#cad8e7")


def panel(draw, y, height, title, lines, rating=None, tone=BLUE):
    x = 556
    draw.rounded_rectangle((x, y, 1136, y + height), 15, fill=WHITE, outline=RULE, width=2)
    draw.rounded_rectangle((x + 21, y + 21, x + 30, y + height - 21), 4, fill=tone)
    title_size = 25
    title_limit = 304 if rating is not None else 495
    while font(title_size, True).getlength(title) > title_limit:
        title_size -= 1
    label(draw, (x + 52, y + 15), title, title_size, tone, True)
    if rating is not None:
        stars(draw, 935, y + 34, rating)
    for i, line in enumerate(lines):
        line_size = 25
        while font(line_size, i == 0).getlength(line) > 495:
            line_size -= 1
        label(draw, (x + 52, y + 58 + i * 33), line, line_size, NAVY, i == 0)


def flow(draw, y, steps):
    left, offset = 556, 200
    for index, (title, subtitle) in enumerate(steps):
        x = left + index * offset
        draw.rounded_rectangle((x, y, x + 177, y + 101), 12, fill=WHITE, outline=RULE, width=2)
        label(draw, (x + 13, y + 15), title, 22, BLUE, True)
        multiline(draw, x + 13, y + 46, subtitle, 18, 150, NAVY)
        if index < len(steps) - 1:
            draw.line((x + 179, y + 52, x + 195, y + 52), fill=BLUE, width=3)
            draw.polygon(((x + 189, y + 47), (x + 197, y + 52), (x + 189, y + 57)), fill=BLUE)


PANELS = {
    "google-review-removal-quote": (
        ("Work approved", ("Two Google reviews", "Scope and fees agreed in writing"), None),
        ("Preparation", ("2 × £29 = £58", "Applies to approved reviews"), None),
        ("If one review is removed", ("£58 + £99 = £157", "Service fees before applicable tax"), 1),
    ),
    "multi-location-google-review-removal": (
        ("Leeds · A1", ("Review describes another location", "Compare the public addresses"), 1),
        ("York · B2", ("Report is waiting for a decision", "Check status before paying for help"), 1),
        ("York · B1", ("Evidence ready for an eligible appeal", "Price the agreed scope"), 1),
    ),
    "google-review-extortion-evidence": (
        ("Public review", ("One-star review appears", "Save the link and date"), 1),
        ("Private demand", ("Payment requested for deletion", "Preserve the exact message"), None),
        ("Case timeline", ("Match the demand to named reviews", "Use Google’s extortion route"), None),
    ),
    "dental-review-patient-information": (
        ("Public dental review", ("A different patient is named", "The review reveals their appointment"), 1),
        ("Evidence note for the report", ("Identify where the disclosure occurs", "Leave out the name and clinical details"), None),
        ("Public response", ("Give a general contact route", "Keep patient details private"), None),
    ),
    "former-employee-google-review": (
        ("Public review", ("Reviewer describes a service visit", "Check the claim about the visit"), 1),
        ("Possible connection", ("Public records show a past role", "Check identity and dates"), None),
        ("Before reporting", ("Document what remains uncertain", "Leave personnel records private"), None),
    ),
    "google-review-disappeared-came-back": (
        ("Earlier capture", ("Review A · same Google listing", "Save the direct link and report status"), 1),
        ("Current listing", ("Similar wording or star rating", "Check the current review link"), 1),
        ("Was it the same item?", ("Compare link, author and dates", "Keep the prior Google decision"), None),
    ),
    "google-review-quote-only": (
        ("Quotation record", ("Site survey completed", "Installation never booked"), None),
        ("Disputed Google review", ("“They installed the system”", "Compare the claim with your service"), 1),
        ("Evidence to keep", ("The visit occurred. The work is disputed.", "Only report a specific policy concern"), None),
    ),
    "aesthetics-clinic-review-photos": (
        ("A review attachment", ("Before-and-after photos", "Identify the particular image"), 2),
        ("Read the caption separately", ("Does the text disclose personal details?", "Use the matching Google reporting route"), None),
        ("Protect the image", ("Record the public review reference", "Keep copies and patient details private"), None),
    ),
    "physiotherapy-review-wrong-clinic": (
        ("Listing A", ("Ground floor · Sports physiotherapy", "The review appears on this profile"), 1),
        ("Listing B", ("First floor · Different practice", "Compare trading name and entrance"), None),
        ("Match the review to the location", ("Same street address, distinct practices", "Use public details to explain the mismatch"), None),
    ),
    "google-reviews-after-business-takeover": (
        ("Before the takeover", ("Same café and public address", "Previous owner controls the listing"), 2),
        ("After the takeover", ("Reviews stay on the café’s profile", "Transfer primary ownership"), 2),
        ("One disputed review", ("Describes a bicycle repair elsewhere", "Assess that specific mismatch"), 1),
    ),
    "private-gp-google-review-reply": (
        ("Public Google review", ("“Nobody called me back.”", "The reviewer raises an access complaint"), 1),
        ("Neutral public reply", ("Invite the person to contact the practice", "Leave attendance and care out of the reply"), None),
        ("Private complaints route", ("Direct the issue to the practice team", "Check any separate policy concern"), None),
    ),
    "private-scan-clinic-companion-google-review": (
        ("Clinic review", ("“I waited at reception with them.”", "Check what the writer experienced"), 2),
        ("A claim about the scan", ("The writer describes another person’s care", "Handle details through a private route"), None),
        ("Evidence for any report", ("Save the public link and relevant category", "Leave appointment and patient details out"), None),
    ),
    "pharmacy-google-review-wrong-seller": (
        ("Public Google review", ("“My online order never arrived.”", "Check which seller took the order"), 1),
        ("Local pharmacy listing", ("local-pharmacy.example", "Check public services and ordering partners"), None),
        ("Online seller", ("medicine-shop.example", "Compare the address and trading name"), None),
    ),
    "hotel-third-party-google-review": (
        ("Hotel review · check its source", ("Open the review’s publisher label", "Match the property name and address"), 1),
        ("Third-party booking provider", ("Question about its review? Use that source.", "A wrong-property link goes to Google support."), None),
        ("Google review", ("A policy concern goes to Google’s review tool", "Send the identifiable Google review for help"), None),
    ),
    "franchise-google-review-removal": (
        ("Branch review · Bristol", ("Record the exact listing and review", "Identify the franchisee who operates it"), 1),
        ("Written approval", ("Agree who can commission the scope", "Confirm who will pay each service fee"), None),
        ("Google profile access", ("Check the account that can act", "Confirm who will file or check the report"), None),
    ),
    "duplicate-google-reviews-two-accounts": (
        ("Review A", ("“The green side gate was locked”", "Save the first review link"), 1),
        ("Review B", ("“The green side gate was locked”", "Save the second review link"), 1),
        ("Check the context", ("Compare the wording, dates and listing", "Two accounts can describe the same event"), None),
    ),
    "hearing-clinic-device-recall-review": (
        ("Google review", ("A recall and a fitting are mentioned", "Which part concerns the clinic’s service?"), 2),
        ("Product safety notice", ("Confirm the source of the notice", "Use the provider’s safety route"), None),
        ("Fitting or aftercare", ("Check what the reviewer experienced", "Handle personal details privately"), None),
    ),
    "wedding-venue-supplier-google-review": (
        ("The venue’s Google review", ("The reviewer describes a booking dispute", "Check their role in the transaction"), 1),
        ("Public supplier relationship", ("Match a supplier’s listing to the venue", "Leave private contract details out"), None),
        ("Direct experience", ("Check whether they also dealt with the venue", "Report a specific policy concern"), None),
    ),
    "conveyancing-other-party-google-review": (
        ("Google review of the firm", ("The reviewer describes buying a property", "Check what they say the firm did"), 1),
        ("Direct contact", ("Could the writer have dealt with the firm?", "Record the distinction privately"), None),
        ("Alleged client role", ("Identify the precise passage to assess", "Leave matter and party details out"), None),
    ),
    "agency-google-review-removal-handover": (
        ("Review to hand over", ("Match it to the correct business listing", "Save the review link and current status"), 1),
        ("Evidence record", ("Document the policy issue and supporting fact", "Keep uncertain facts visible"), None),
        ("Authority and action", ("Identify who can approve and who can act", "Agree the next step before fees are incurred"), None),
    ),
    "google-review-affiliate-link": (
        ("A review with a link", ("Check what the writer asks readers to do", "Read the full review before reporting"), 2),
        ("Neutral product reference", ("The writer explains what they used", "Separate the link from the experience"), None),
        ("Promotional passage", ("A referral link and a discount code", "Locate the promotion for the report"), None),
    ),
    "dentist-left-practice-google-review": (
        ("Dental practice", ("Save the practice’s public profile", "Match the listed address to the visit date"), None),
        ("Dentist’s own profile", ("Check which location it represents", "Keep the practitioner and practice distinct"), None),
        ("Review of an earlier visit", ("Check which business the review describes", "Keep treatment details out of the report"), 2),
    ),
    "google-review-appeal-finished": (
        ("Google’s final decision", ("Match the result email to this review", "Keep its link and the date of the decision"), None),
        ("Review still visible", ("Check whether it is the same review", "Compare the link and the latest wording"), 1),
        ("Written scope", ("Case audit and evidence review", "Check separately if a reporting route is open"), None),
    ),
    "google-review-report-manager-left": (
        ("Affected branch", ("Find the correct public Business Profile", "Keep the link for the handover"), None),
        ("Authorised business account", ("Invite the incoming manager", "Use the account associated with the profile"), None),
        ("Review case record", ("Check the review’s current status", "Record the reference and any missing details"), 1),
    ),
    "google-reviews-every-branch": (
        ("Branch with the original dispute", ("The review describes a real interaction", "Record what happened at this site"), 1),
        ("Another branch review", ("The writer describes a separate visit", "Check this branch’s own service record"), 1),
        ("Repeated review on a third listing", ("The text describes the original branch", "Compare the listing, wording and dates"), 1),
    ),
    "google-review-refund-threat": (
        ("A refund request", ("The customer disputes a transaction", "Handle the complaint through your process"), None),
        ("A warning about further reviews", ("Save the exact wording and timestamps", "Check what the sender asks for"), None),
        ("Money for removing a live review", ("A demand is tied to a specific rating", "Check Google’s merchant reporting route"), 1),
    ),
    "reply-while-google-review-report-open": (
        ("Google review report", ("Decision pending", "Record the date and review reference"), 1),
        ("Public reply", ("Invite the reviewer to contact the team", "Keep personal and case details private"), None),
        ("Internal record", ("Track the report and the published reply", "Check the decision in Google’s tool"), None),
    ),
    "promotional-spam-google-reviews-across-businesses": (
        ("Print shop · review to report", ("“Claim the unrelated voucher today”", "Record the review and listing links"), 1),
        ("Bookshop · comparison", ("“Claim the unrelated voucher today”", "Save the public comparison link"), 1),
        ("Garage · comparison", ("“Claim the unrelated voucher today”", "Record the wording and capture date"), 1),
    ),
    "salon-previous-tenant-google-reviews": (
        ("Previous tenant’s Maps listing", ("The former barbershop moved", "Record which profile carries older reviews"), 2),
        ("New salon at the same address", ("Check its name and public listing link", "Look for signs of trading continuity"), None),
        ("Review about one of the salons", ("Match the visit, business and services", "Resolve a listing mix-up first"), 1),
    ),
    "recruitment-agency-applicant-google-review": (
        ("Google review", ("“Nobody called me back.”", "Check what interaction the author describes"), 1),
        ("Applicant experience", ("Interview, application or callback", "The writer may have dealt with the agency"), None),
        ("A claim about hiring staff", ("Check the claimed role against public facts", "Keep applicant records out of the enquiry"), None),
    ),
    "google-reviewer-changed-display-name": (
        ("3 Nov · Public name A", ("Review reference R-17", "Save the capture and date reported"), 1),
        ("10 Nov · Public name B", ("Same public review reference R-17", "Compare the listing and any text edits"), 1),
        ("Google case status", ("Check the report for the matching item", "Keep the reviewer’s identity uncertain"), None),
    ),
}


def render(post):
    image = Image.new("RGB", (1200, 630), SOFT)
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 495, 629), fill=NAVY)
    draw.polygon(((480, 0), (615, 0), (495, 630), (480, 630)), fill=NAVY)
    for y in range(35, 620, 32):
        for x in range(650, 1190, 32):
            draw.ellipse((x, y, x + 2, y + 2), fill=RULE)
    draw.rectangle((61, 92, 113, 100), fill=GOLD)
    label(draw, (61, 51), "REVIEWRESOLVE · ILLUSTRATED EXAMPLE", 17, "#c7daf0", True)
    y = multiline(draw, 61, 148, post["visual"]["title"], 57, 413, WHITE, True)
    multiline(draw, 61, y + 32, post["visual"]["subtitle"], 25, 376, "#deebf9")
    slug = post["slug"]
    if slug == "one-star-google-rating-no-text":
        panel(draw, 56, 122, "New Google rating", ("No review text",), 1)
        chart = post["study"]
        draw.rounded_rectangle((556, 204, 1136, 574), 16, fill=WHITE, outline=RULE, width=2)
        label(draw, (587, 229), "Effect on an assumed 4.60 average", 27, NAVY, True)
        values = chart["series"]
        highest = max(point["value"] for point in values)
        for i, point in enumerate(values):
            row = 292 + 62 * i
            label(draw, (587, row), point["label"], 20, MUTED, True)
            draw.rounded_rectangle((815, row + 8, 1034, row + 27), 8, fill=SOFT)
            width = max(4, round(219 * point["value"] / highest))
            draw.rounded_rectangle((815, row + 8, 815 + width, row + 27), 8, fill=BLUE)
            label(draw, (1052, row), str(point["value"]), 20, NAVY, True)
    elif slug == "aesthetics-clinic-review-photos":
        panel(draw, 56, 116, "Public review", ("Two attached photos and a caption",), 2)
        for x, title in [(556, "Before"), (853, "After")]:
            draw.rounded_rectangle((x, 193, x + 283, 396), 15, fill=WHITE, outline=RULE, width=2)
            draw.rounded_rectangle((x + 24, 217, x + 259, 340), 8, fill=SOFT)
            draw.rectangle((x + 48, 238, x + 235, 319), outline=BLUE, width=3)
            draw.line((x + 49, 295, x + 108, 260, x + 154, 288, x + 203, 267, x + 232, 283), fill=BLUE, width=3)
            draw.rounded_rectangle((x + 71, 270, x + 213, 298), 3, fill=NAVY)
            label(draw, (x + 24, 352), title, 23, BLUE, True)
        panel(draw, 423, 151, "Caption and photos", ("Record which item raises the concern.", "Keep copies and patient details private."))
    elif slug == "physiotherapy-review-wrong-clinic":
        panel(draw, 56, 106, "Same street address", ("Two public business profiles",))
        draw.rounded_rectangle((556, 185, 1136, 414), 15, fill=WHITE, outline=RULE, width=2)
        for y, title, place in [(211, "First floor · Listing B", "Different clinic and trading name"),
                                (312, "Ground floor · Listing A", "Where the review appears")]:
            draw.rounded_rectangle((583, y, 1109, y + 76), 8, fill=SOFT if y == 211 else "#f8e7e9")
            label(draw, (610, y + 7), title, 25, BLUE if y == 211 else RUST, True)
            label(draw, (610, y + 40), place, 22, MUTED)
        panel(draw, 443, 130, "Review mentions upstairs", ("Compare the public entrances and services.",), 1, RUST)
    elif slug == "dental-review-patient-information":
        panel(draw, 56, 155, "Public dental review", ("“I saw", "there for an appointment.”"), 1, RUST)
        draw.rounded_rectangle((701, 120, 1009, 147), 3, fill=NAVY)
        label(draw, (721, 121), "Another patient’s name redacted", 18, WHITE)
        panel(draw, 231, 149, "Evidence note for the report", ("Identify where the disclosure occurs.", "Leave out names and clinical details."))
        panel(draw, 406, 149, "Public response", ("Give a general contact route.", "Keep patient details private."))
    elif slug == "restaurant-delivery-google-review":
        panel(draw, 56, 152, "Delivery complaint", ("“My order never arrived.”", "Identify which part of the order is disputed."), 1, RUST)
        flow(draw, 244, [("Kitchen", "Meal prepared"), ("Handover", "Collection status"), ("Courier", "Delivery record")])
        panel(draw, 385, 169, "Match the complaint to the evidence",
              ("A kitchen ticket can confirm preparation.", "The delivery outcome needs a different record."))
    elif slug == "parcel-shop-google-review-lost-parcel":
        panel(draw, 56, 143, "Google review of a parcel shop",
              ("“The counter kept my return.”", "Check where it was last recorded."), 1, RUST)
        draw.rounded_rectangle((556, 223, 1136, 425), 15, fill=WHITE, outline=RULE, width=2)
        label(draw, (600, 242), "Counter receipt", 23, BLUE, True)
        draw.polygon(((629, 281), (727, 281), (727, 362), (718, 353), (709, 362), (700, 353),
                      (690, 362), (680, 353), (670, 362), (660, 353), (651, 362), (641, 353),
                      (629, 362)), fill=SOFT, outline=BLUE, width=2)
        for row, end in [(304, 711), (319, 694), (334, 704)]:
            draw.line((645, row, end, row), fill=BLUE, width=3)
        label(draw, (595, 378), "Accepted at the shop", 20, NAVY)
        draw.line((758, 326, 895, 326), fill=RULE, width=3)
        draw.polygon(((897, 326), (887, 321), (887, 331)), fill=BLUE)
        label(draw, (921, 242), "Carrier tracking", 23, BLUE, True)
        draw.rounded_rectangle((953, 288, 1039, 360), 5, fill=SOFT, outline=BLUE, width=2)
        draw.polygon(((984, 289), (1006, 289), (1006, 326), (995, 318), (984, 326)), fill=GOLD)
        draw.line((969, 343, 982, 343), fill=BLUE, width=3)
        label(draw, (918, 378), "Later scan at depot", 20, NAVY)
        flow(draw, 460, [("Counter", "Check the visit"), ("Carrier", "Trace the onward scan"),
                          ("Listing", "Match the outlet")])
    elif slug == "google-review-screenshot-no-link":
        panel(draw, 56, 152, "Cropped screenshot", ("Stars and part of a review are visible.", "Save when and where it was captured."), 1, RUST)
        for x, direction in [(570, 1), (1122, -1)]:
            for y, vertical in [(70, 1), (194, -1)]:
                draw.line((x, y, x + direction * 18, y), fill=BLUE, width=3)
                draw.line((x, y, x, y + vertical * 15), fill=BLUE, width=3)
        flow(draw, 244, [("Clues", "Branch and date"), ("Listing", "Match the postcode"), ("Review link", "Copy it if found")])
        panel(draw, 385, 169, "If the review is missing",
              ("Tell us which listing the screenshot came from.", "Explain which details you can still verify."))
    elif slug == "garage-mot-wrong-test-centre-review":
        panel(draw, 56, 152, "Garage Google review", ("The post describes a test elsewhere.", "Check which site it says performed the test."), 1, RUST)
        flow(draw, 244, [("Drop-off", "Vehicle left here"), ("MOT station", "Test done here"), ("Review", "Listing it names")])
        panel(draw, 385, 169, "Compare the public addresses",
              ("A real handover can be part of the experience.", "Keep vehicle details out of the enquiry."))
    elif slug == "google-review-appeals-evidence-per-review":
        panel(draw, 56, 130, "Three declined reports", ("Check the appeal option for each review.",), 1, RUST)
        flow(draw, 211, [("Review A", "Two addresses"), ("Review B", "Private number"), ("Review C", "Possible conflict")])
        draw.rounded_rectangle((556, 341, 1136, 556), 15, fill=WHITE, outline=RULE, width=2)
        label(draw, (584, 363), "Evidence matches in the fictional example", 24, NAVY, True)
        for i, item in enumerate(post["study"]["series"]):
            row = 420 + 51 * i
            label(draw, (584, row), item["label"], 22, BLUE, True)
            draw.rounded_rectangle((792, row + 6, 1019, row + 27), 8, fill=SOFT)
            draw.rounded_rectangle((792, row + 6, 792 + round(227 * item["value"] / 6), row + 27), 8, fill=BLUE)
            label(draw, (1039, row), f'{item["value"]} / 6', 22, NAVY, True)
    elif slug == "vet-practice-viral-google-reviews":
        panel(draw, 56, 136, "Public post starts circulating",
              ("Capture its timestamp and public link.", "Mark when the review activity followed."))
        flow(draw, 225, [("Review A", "Visit described"), ("Review B", "Explicit no visit"), ("Review C", "Unclear")])
        panel(draw, 384, 170, "One-star reviews after a public post",
              ("Log each review separately.", "Timing helps explain the pattern."), 1, RUST)
    elif slug == "fertility-clinic-edited-google-review":
        panel(draw, 56, 142, "Earlier capture", ("The review describes an appointment.", "Save its public link and capture date."), 1, RUST)
        panel(draw, 225, 155, "Later capture of the same review", ("The third line now adds private details.", " "), 1, RUST)
        draw.rounded_rectangle((608, 314, 980, 339), 4, fill=NAVY)
        label(draw, (622, 315), "Clinical detail redacted", 18, WHITE)
        panel(draw, 408, 147, "Update the report note", ("Point to the changed line.", "Keep private information out of the handover."))
    elif slug == "letting-agency-landlord-repairs-review":
        panel(draw, 56, 152, "Google review of the agency",
              ("The tenant describes a repair delay.", "Separate the repair from the response."), 1, RUST)
        flow(draw, 244, [("Tenant report", "Issue raised"), ("Agency", "Reply or hand-off"), ("Landlord", "Repair decision")])
        panel(draw, 384, 169, "Check the passage about communication",
              ("The tenant may have dealt with your team.", "Identify who handled each stage."))
    elif slug == "google-review-staff-private-phone":
        panel(draw, 56, 157, "Public review", ("Quotes a work email and adds", " "), 1, RUST)
        draw.rounded_rectangle((608, 148, 979, 175), 4, fill=NAVY)
        label(draw, (622, 149), "Staff member’s private number redacted", 18, WHITE)
        panel(draw, 241, 146, "Public business switchboard", ("Compare the company’s contact page.", "Confirm the distinction privately."))
        panel(draw, 414, 145, "What to put in the report", ("Point to the line where the number appears.", "Avoid repeating the number itself."))
    elif slug == "clinic-booking-agency-google-review":
        panel(draw, 56, 151, "Clinic review",
              ("The appointment and payment are disputed.", "Separate what happened at each stage."), 2)
        flow(draw, 243, [("Booking", "Agency or clinic"), ("Payment", "Which merchant?"), ("Care", "Which clinic?")])
        panel(draw, 382, 175, "Check what each business actually handled",
              ("A booking complaint can involve both teams.", "Keep account and patient details private."))
    elif slug == "nursery-google-review-names-child":
        panel(draw, 56, 155, "Public nursery review",
              ("The review identifies a child.", ""), 1, RUST)
        draw.rounded_rectangle((608, 146, 986, 174), 4, fill=NAVY)
        label(draw, (622, 147), "Child’s details redacted", 18, WHITE)
        draw.rounded_rectangle((556, 234, 1136, 382), 15, fill=WHITE, outline=RULE, width=2)
        draw.rounded_rectangle((581, 258, 733, 355), 6, fill=SOFT, outline=RULE, width=2)
        draw.line((595, 333, 618, 308, 644, 324, 674, 294, 715, 330), fill=BLUE, width=3)
        draw.rounded_rectangle((598, 296, 715, 324), 3, fill=NAVY)
        label(draw, (757, 265), "Separate photo attachment", 23, BLUE, True)
        label(draw, (757, 308), "Record where it appears.", 23, NAVY)
        panel(draw, 407, 147, "Restricted handover note",
              ("Identify the review and the affected line.", "Leave names and images out of the enquiry."))
    elif slug == "boiler-warranty-google-review":
        panel(draw, 56, 151, "Review of a boiler installer",
              ("The customer describes a warranty dispute.", "Check when the problem arose."), 1, RUST)
        flow(draw, 243, [("Installation", "Who fitted it?"), ("Warranty", "Who decided?"), ("Later visit", "Who attended?")])
        panel(draw, 382, 175, "Match each claim to the right business",
              ("A genuine installation issue can still belong here.", "Document a specific mismatch if you find one."))
    elif slug == "gym-membership-branch-google-review":
        panel(draw, 56, 151, "Gym branch review",
              ("Membership moved before the complaint.", "Check the listing and date."), 1, RUST)
        flow(draw, 243, [("Former gym", "Recorded home club"), ("New branch", "Visits and dates"), ("Central team", "Support handling")])
        panel(draw, 382, 175, "Who handled the disputed step?",
              ("A transferred membership can involve both sites.", "Check the actual interaction before reporting."))
    elif slug == "holiday-let-cancelled-booking-google-review":
        panel(draw, 56, 151, "Holiday-let review",
              ("The booking was cancelled before arrival.", "Which part describes a real interaction?"), 1, RUST)
        flow(draw, 243, [("Booking", "Reservation made"), ("Cancellation", "Notice received"), ("Check-in", "Stay unconfirmed")])
        panel(draw, 382, 175, "Separate booking from a claim about the stay",
              ("A guest can review the booking experience.", "Check any specific claim about the property."))
    elif slug == "pending-google-review-report":
        panel(draw, 56, 151, "Decision pending",
              ("Google is reviewing the report.", "Record the status and date seen."))
        draw.ellipse((1016, 86, 1101, 171), outline=BLUE, width=4)
        draw.line((1058, 106, 1058, 129, 1078, 139), fill=BLUE, width=5)
        flow(draw, 243, [("Check", "Same review"), ("Prepare", "Save new evidence"), ("Decision", "See options")])
        panel(draw, 382, 175, "Choose what needs work while you wait",
              ("A status check is available in Google’s free tool.", "Price a defined evidence task if one is needed."))
    elif slug == "google-business-profile-merge-unfamiliar-reviews":
        for y, title, description in [(58, "Profile A", "Camera repairs"), (133, "Profile B", "Laundry unit")]:
            draw.rounded_rectangle((556, y, 779, y + 58), 9, fill=WHITE, outline=RULE, width=2)
            label(draw, (570, y + 6), title, 19, BLUE, True)
            label(draw, (570, y + 30), description, 18, NAVY)
            draw.line((781, y + 29, 826, y + 29, 826, 124, 861, 124), fill=BLUE, width=3)
        draw.polygon(((858, 119), (867, 124), (858, 129)), fill=BLUE)
        draw.rounded_rectangle((870, 81, 1136, 166), 10, fill=WHITE, outline=RULE, width=2)
        label(draw, (889, 92), "Visible profile", 22, BLUE, True)
        label(draw, (889, 124), "Camera repair listing", 20, NAVY)
        panel(draw, 216, 145, "Review about camera repairs",
              ("“The camera service was delayed.”", "It may belong to the surviving profile."), 2)
        panel(draw, 384, 169, "Review about laundry",
              ("“My washing was not ready.”", "Check the merge, then the individual review."), 1, RUST)
    elif slug == "subcontractor-google-review":
        panel(draw, 56, 151, "Google review of the builder",
              ("A subcontractor carried out the work.", "Check who took responsibility for it."), 1, RUST)
        flow(draw, 243, [("Homeowner", "Reported defect"), ("Builder", "Agreed the job"), ("Subcontractor", "Worked on site")])
        label(draw, (556, 375), "Separate paving agreement", 23, NAVY, True)
        flow(draw, 428, [("Homeowner", "Agreed paving"), ("Paving firm", "Directly hired"), ("Review", "Check the claim")])
    elif slug == "driving-school-test-examiner-google-review":
        panel(draw, 56, 151, "Driving school review",
              ("The complaint describes the driving test.", "Check what role the school actually had."), 1, RUST)
        flow(draw, 243, [("Driving school", "Lessons or vehicle"), ("Test provider", "Conduct of test"), ("Review", "Specific claim")])
        panel(draw, 382, 175, "Match the complaint to the right route",
              ("Use the test provider for examiner conduct.", "Check a separate claim about the school."))
    elif slug == "google-review-removal-agency-owner-access":
        panel(draw, 56, 131, "Disputed review", ("Identify the review and policy concern.",), 1, RUST)
        panel(draw, 210, 145, "Agency requests primary ownership",
              ("Ask which task requires access.", "Keep the business in control of its profile."))
        flow(draw, 407, [("Define scope", "Agree the work"), ("Check roles", "Limit permissions"),
                          ("Record exit", "Set a handover date")])
    elif slug == "remove-one-sentence-google-review":
        panel(draw, 56, 221, "Review of a repair shop",
              ("“My repair wasn’t ready when they said it would be.”", ""), 2, RUST)
        draw.rounded_rectangle((608, 160, 1059, 194), 5, fill=NAVY)
        label(draw, (622, 162), "Another customer’s home address redacted", 20, WHITE)
        label(draw, (608, 214), "Flag the sentence that discloses private details.", 21, MUTED)
        panel(draw, 309, 101, "The author can edit their review", ("They control their own wording.",))
        panel(draw, 436, 120, "The business can report the review",
              ("Point Google to the private disclosure.",))
    elif slug == "google-fake-review-warning-appeal":
        draw.rounded_rectangle((556, 56, 1136, 250), 15, fill=WHITE, outline=RULE, width=2)
        label(draw, (581, 73), "Google Maps business listing", 27, NAVY, True)
        draw.rounded_rectangle((580, 121, 1112, 182), 7, fill="#f9e9c9")
        label(draw, (602, 132), "Warning about removed fake reviews", 24, "#734a14", True)
        stars(draw, 597, 215, 0)
        panel(draw, 275, 119, "Google notice about your profile",
              ("Open the restriction appeal route.",))
        panel(draw, 419, 130, "A disputed individual review",
              ("Check the post and its report status separately.",), 1, RUST)
    elif slug == "google-review-impersonates-clinic-consultant":
        for x, label_text, detail, colour in [
            (556, "Clinic staff page", "Published consultant", BLUE),
            (853, "Maps contributor", "Claims same identity", RUST),
        ]:
            draw.rounded_rectangle((x, 56, x + 283, 290), 15, fill=WHITE, outline=RULE, width=2)
            label(draw, (x + 21, 78), label_text, 24, colour, True)
            draw.ellipse((x + 21, 126, x + 108, 213), fill=SOFT, outline=RULE, width=2)
            draw.ellipse((x + 51, 140, x + 78, 167), fill=BLUE)
            draw.rounded_rectangle((x + 39, 172, x + 90, 199), 13, fill=BLUE)
            label(draw, (x + 21, 236), detail, 21, NAVY)
        panel(draw, 324, 184, "A separate review on the clinic listing",
              ("Record its link and the claim of authority.", "Save the contributor and clinic page links too."), 1, RUST)
    elif slug == "delete-google-business-profile-remove-reviews":
        panel(draw, 56, 138, "Remove profile content and managers",
              ("Account access and owner replies can be lost.",))
        panel(draw, 219, 143, "Public customer review",
              ("The customer’s review can remain on Maps.",), 1, RUST)
        flow(draw, 422, [("Open business", "Keep the listing"), ("Duplicate", "Resolve the listing"),
                          ("One review", "Check the policy")])
    elif slug == "google-review-fraud-allegation-solicitor":
        panel(draw, 56, 148, "One-star review of the business",
              ("Save the exact allegation and its public link.",), 1, RUST)
        draw.rounded_rectangle((608, 152, 921, 183), 5, fill="#f9e9c9")
        label(draw, (622, 154), "“Fraud” allegation marked", 20, "#734a14", True)
        panel(draw, 231, 128, "Google Maps policy",
              ("Identify a specific policy concern in the post.",))
        panel(draw, 388, 159, "Solicitor and legal route",
              ("Record the exact words, context and dates.", "Ask a solicitor to assess the legal issue."), tone=RUST)
    elif slug == "paid-one-star-google-reviews":
        panel(draw, 47, 110, "Cash offer naming a workshop", ("Target · North Bristol branch",), tone=RUST)
        for y, title, note in [
            (175, "Review A", "Publicly acknowledges the payment offer"),
            (292, "Review B", "Repeats the phrase “purple service envelope”"),
            (409, "Review C", "Similar timing. Connection unconfirmed"),
        ]:
            panel(draw, y, 100, title, (note,), 1, RUST if y < 409 else BLUE)
    elif slug == "ai-written-google-review-fake-evidence":
        panel(draw, 51, 140, "Review A · MRI scan",
              ("The branch page lists ultrasound only.", "Check what the branch offered at the time."), 1, RUST)
        panel(draw, 222, 140, "Review B · ultrasound delay",
              ("The branch offers this appointment.", "Investigate the complaint privately."), 1)
        draw.rounded_rectangle((556, 405, 1136, 546), 15, fill=WHITE, outline=RULE, width=2)
        label(draw, (608, 429), "Writing style alone", 26, BLUE, True)
        label(draw, (608, 471), "Cannot tell you whether a visit took place.", 23, NAVY)
    elif slug == "google-maps-review-report-cancelled":
        panel(draw, 45, 106, "Maps report history", ("Status · Report cancelled",), tone=RUST)
        panel(draw, 176, 145, "Monday · original review",
              ("The customer describes a delay.", ""), 1, RUST)
        draw.rounded_rectangle((608, 264, 1020, 296), 5, fill=NAVY)
        label(draw, (622, 267), "Staff member’s private number redacted", 20, WHITE)
        panel(draw, 348, 153, "Wednesday · same review link",
              ("The complaint about the delay is still visible.", "The private number is gone."), 1)
        label(draw, (608, 530), "Record what changed before reporting again.", 22, MUTED, True)
    elif slug == "google-review-removal-invoice-check":
        panel(draw, 52, 148, "Invoice · success fees",
              ("Review A     £99", "Review C     £99"))
        for y, title, note, tone in [
            (224, "A · matched decision", "The outcome matches the invoiced review.", BLUE),
            (330, "B · still visible", "No success fee in this example.", MUTED),
            (436, "C · outcome unconfirmed", "Ask for a record tied to this review.", RUST),
        ]:
            panel(draw, y, 91, title, (note,), tone=tone)
    elif slug == "google-maps-review-summary-wrong-business":
        panel(draw, 55, 160, "Google Maps listing · fictional Leeds hotel",
              ("An unfamiliar phrase appears under the name.",))
        draw.rounded_rectangle((608, 158, 1000, 194), 6, fill="#f9e9c9")
        label(draw, (623, 161), "“24-hour room service”", 24, "#734a14", True)
        panel(draw, 245, 123, "Editorial summary",
              ("Check whether the hotel offers that service.",))
        panel(draw, 401, 141, "An individual customer review",
              ("Open the contribution and check its wording.", "Report the item where the issue actually appears."), 2, RUST)
    elif slug == "google-review-still-in-website-widget":
        panel(draw, 56, 164, "Google Maps · current listing",
              ("4.3 average · 49 ratings", "The disputed review is no longer displayed."), 4)
        panel(draw, 248, 164, "Branch website · older widget feed",
              ("4.2 average · 50 ratings", "The older copy still includes the review."), 4, RUST)
        flow(draw, 450, [("Source", "Compare the listing"), ("Feed", "Check the refresh"),
                          ("Website", "Verify both displays")])
    elif slug == "google-review-fake-clinic-payment-link":
        panel(draw, 50, 167, "Review on a clinic listing",
              ("A post asks for an appointment deposit.", ""), 1, RUST)
        draw.rounded_rectangle((608, 145, 1020, 181), 5, fill=NAVY)
        label(draw, (622, 149), "Suspected payment link redacted", 22, WHITE)
        panel(draw, 239, 110, "Use the clinic’s established booking contact",
              ("Check the public website or usual phone number.",))
        panel(draw, 376, 159, "Two reports cover two different items",
              ("Google · flag the review on Maps.", "NCSC · report the suspected scam destination."))
    elif slug == "restaurant-food-hygiene-rating-google-review":
        panel(draw, 52, 130, "Google review · 24 October",
              ("“It still has a council hygiene rating of 2.”",), 1, RUST)
        for x, heading, value, date_line, colour in [
            (556, "Earlier inspection", "2", "4 June", RUST),
            (853, "Later inspection", "5", "9 October", BLUE),
        ]:
            draw.rounded_rectangle((x, 211, x + 283, 421), 15, fill=WHITE, outline=RULE, width=2)
            label(draw, (x + 22, 231), heading, 25, colour, True)
            label(draw, (x + 23, 267), value, 70, colour, True)
            label(draw, (x + 22, 366), date_line, 23, NAVY)
        panel(draw, 447, 111, "Same premises, different dates",
              ("The manager verified the later record on 20 October.",))
    elif slug == "clone-firm-google-reviews":
        panel(draw, 52, 128, "One-star Google review",
              ("The reviewer describes paying a deposit.",), 1, RUST)
        panel(draw, 202, 129, "Genuine firm · contact listed by the FCA",
              ("Compare the published website and number.",))
        panel(draw, 354, 128, "Reported clone · different contact details",
              ("The firm reference number appears to match.",), tone=RUST)
        label(draw, (590, 521), "Check full contact details, including the domain.", 22, NAVY, True)
    elif slug == "hotel-google-review-photo-wrong-property":
        panel(draw, 51, 104, "Room photo in a one-star review",
              ("Compare the image to dated room references.",), 1, RUST)
        for x, heading, arched, tone in [
            (556, "Review photo", True, RUST),
            (753, "York reference", False, MUTED),
            (950, "Harrogate reference", True, BLUE),
        ]:
            draw.rounded_rectangle((x, 186, x + 186, 387), 13, fill=WHITE, outline=RULE, width=2)
            label(draw, (x + 12, 204), heading, 18, tone, True)
            window = (x + 49, 243, x + 139, 320)
            if arched:
                draw.rounded_rectangle(window, 38, fill=SOFT, outline=BLUE, width=3)
                draw.rectangle((x + 49, 281, x + 139, 320), fill=SOFT, outline=BLUE, width=3)
                for offset in (79, 109):
                    draw.line((x + offset, 281, x + offset, 320), fill=BLUE, width=2)
                draw.rounded_rectangle((x + 66, 335, x + 122, 359), 3, fill=SOFT, outline=BLUE, width=2)
                draw.line((x + 94, 335, x + 94, 359), fill=BLUE, width=2)
            else:
                draw.rectangle(window, fill=SOFT, outline=MUTED, width=3)
                draw.line((x + 94, 243, x + 94, 320), fill=MUTED, width=3)
        panel(draw, 422, 139, "Look for features that distinguish the rooms",
              ("Compare the window and the tiled recess.", "A match on a common fixture tells you less."))
    elif slug == "wedding-guest-one-star-google-reviews":
        panel(draw, 50, 107, "Six one-star reviews",
              ("All refer to the same reception.",), 1, RUST)
        for y, heading, line, tone in [
            (180, "First-hand account", "The guest describes what happened at the venue.", BLUE),
            (301, "Explicitly second-hand", "A friend described the reception.", RUST),
            (422, "Experience unclear", "The rating alone gives little to check.", MUTED),
        ]:
            panel(draw, y, 100, heading, (line,), tone=tone)
    elif slug == "google-review-reveals-home-address":
        panel(draw, 49, 109, "Service-area Business Profile",
              ("Home address hidden on profile.",))
        draw.rounded_rectangle((993, 67, 1110, 140), 6, fill=SOFT)
        draw.line((1004, 111, 1045, 92, 1099, 116), fill=RULE, width=5)
        draw.line((1050, 73, 1073, 134), fill=RULE, width=4)
        draw.ellipse((1031, 81, 1084, 132), outline=BLUE, width=2)
        panel(draw, 185, 159, "One-star review text",
              ("The reviewer publishes a home address.", ""), 1, RUST)
        draw.rounded_rectangle((608, 278, 1004, 311), 4, fill=NAVY)
        label(draw, (622, 281), "Residential address redacted", 20, WHITE)
        panel(draw, 373, 154, "Separate photo attached to the review", ())
        draw.rounded_rectangle((608, 431, 714, 498), 5, fill=SOFT, outline=RULE, width=2)
        draw.polygon(((618, 474), (649, 445), (701, 477), (701, 490), (618, 490)), fill=RULE)
        draw.rounded_rectangle((643, 470, 693, 482), 2, fill=NAVY)
        label(draw, (732, 438), "The photo can expose the same detail.", 20, NAVY, True)
        label(draw, (732, 469), "Report the exact photo separately.", 20, NAVY)
    elif slug == "letting-agency-deposit-dispute-google-review":
        panel(draw, 52, 154, "One-star review of a letting agent",
              ("“The scheme let them keep the full £200.”", "The tenant also describes slow replies."), 1, RUST)
        draw.line((607, 140, 1021, 140), fill=GOLD, width=3)
        panel(draw, 230, 160, "Deposit decision · fictional England case",
              ("Cleaning awarded  £100", "Damage awarded  £0"))
        panel(draw, 418, 129, "What the decision can establish",
              ("Compare the award with the exact claim.", "Check any complaint about replies separately."))
    elif slug == "google-ads-shop-rating-vs-maps-reviews":
        panel(draw, 54, 150, "Google search ad · UK shop domain",
              ("3.8 stars · shop rating", "Check the domain, country and review source."))
        panel(draw, 226, 150, "Google Maps · high-street branch",
              ("4.6 stars · 50 Google ratings", "Find the individual review on the branch listing."))
        flow(draw, 429, [("Capture", "Record the stars"), ("Trace", "Identify the source"),
                          ("Report", "Use the right route")])
    elif slug == "google-reviews-public-event-politics":
        panel(draw, 56, 151, "Google review after an event",
              ("Check for a visit or a service.", "Read the full review first."), 1, RUST)
        draw.rounded_rectangle((980, 111, 1109, 180), 6, fill=SOFT, outline=BLUE, width=2)
        draw.ellipse((974, 136, 986, 148), fill=WHITE)
        draw.ellipse((1103, 136, 1115, 148), fill=WHITE)
        label(draw, (998, 118), "EVENT", 18, BLUE, True)
        label(draw, (998, 144), "ADMIT ONE", 14, MUTED)
        flow(draw, 243, [("Event visit", "First-hand account"), ("Commentary", "General politics"), ("Mixed", "Read both claims")])
        panel(draw, 382, 175, "Compare public posts from the same event",
              ("Treat a service complaint on its own facts.", "Document commentary that describes no visit."))
    elif slug == "care-home-google-review-names-resident":
        panel(draw, 55, 158, "Public care-home review", ("“I waited at reception.”", ""), 1, RUST)
        draw.rounded_rectangle((608, 156, 1014, 189), 5, fill=NAVY)
        label(draw, (621, 160), "Resident’s name and health detail omitted", 18, WHITE)
        draw.line((846, 213, 846, 251), fill=BLUE, width=3)
        draw.line((693, 251, 998, 251), fill=BLUE, width=3)
        for x, heading, text, tone in [
            (556, "Care complaint", "Send the visitor’s concern to the home’s complaints lead.", BLUE),
            (861, "Public disclosure", "Record where it appears and check Google’s privacy policy.", RUST),
        ]:
            draw.line((x + 137, 251, x + 137, 283), fill=BLUE, width=3)
            draw.rounded_rectangle((x, 283, x + 275, 458), 14, fill=WHITE, outline=RULE, width=2)
            label(draw, (x + 18, 304), heading, 24, tone, True)
            multiline(draw, x + 18, 355, text, 21, 235, NAVY)
        panel(draw, 487, 103, "Public reply", ("Give a private contact route.",))
    else:
        for i, (title, lines, rating) in enumerate(PANELS[slug]):
            panel(draw, 56 + 175 * i, 149, title, lines, rating, RUST if rating == 1 else BLUE)
    image.save(OUTPUT / (slug + ".webp"), "WEBP", quality=84, method=6)


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    sources = ROOT / "content" / "blog"
    requested = [sources / (slug + ".json") for slug in sys.argv[1:]]
    for source in requested or sorted(sources.glob("*.json")):
        render(json.loads(source.read_text(encoding="utf-8")))
