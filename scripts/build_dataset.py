#!/usr/bin/env python3
"""One-off authoring helper. The committed inputs are the JSON and CSV files."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def lead(
    num,
    company,
    domain,
    person,
    title,
    signals,
    expected,
    rationale,
    summary,
    notes="",
    email=None,
    extra=None,
    industry=None,
):
    if email is None:
        if domain and person:
            email = f"{person.lower().replace(' ', '.')}@{domain}"
        else:
            email = ""
    return {
        "num": num,
        "company": company,
        "domain": domain,
        "person_name": person,
        "title": title,
        "email": email,
        "signals": signals,
        "notes": notes,
        "expected": expected,
        "rationale": rationale,
        "summary": summary,
        "extra": extra or {},
        "industry": industry,
    }


LEADS = [
    lead(
        1, "Northwind Logistics", "northwind-logistics.example", "Alicia Chen", "VP of People",
        {"headcount": 2400, "recent_layoffs": True, "layoff_count": 180, "headcount_trend": "decline"},
        "auto_route",
        "HR buyer at 2,400 employees with a recent layoff. This is an outplacement fit.",
        "Northwind Logistics has a layoff of about 180 roles. Headcount is about 2,400 and trending down.",
        industry="Logistics",
    ),
    lead(
        2, "Harborline Health", "harborline-health.example", "Marcus Hale", "Chief People Officer",
        {"headcount": 890, "recent_layoffs": True, "layoff_count": 60},
        "auto_route",
        "Chief people officer at an in-band healthcare employer that just cut about 60 roles.",
        "Harborline Health cut about 60 roles. The people team is the buying center.",
        industry="Healthcare",
    ),
    lead(
        3, "Brightlane Software", "brightlane.example", "Priya Shah", "Head of L&D",
        {"headcount": 1200, "funding_stage": "Series C", "hiring": True, "headcount_trend": "growth"},
        "auto_route",
        "L&D leader at a 1,200 person company that raised a Series C and is hiring.",
        "Brightlane Software raised a Series C and is hiring. Headcount is about 1,200.",
        industry="Software",
    ),
    lead(
        4, "Copperline Manufacturing", "copperline-mfg.example", "Elena Vasquez", "Director of Talent Development",
        {"headcount": 3500, "recent_layoffs": True, "layoff_count": 400, "headcount_trend": "decline"},
        "auto_route",
        "Talent development director at 3,500 employees during a 400 person layoff.",
        "Copperline Manufacturing cut about 400 roles. Headcount is about 3,500.",
        industry="Manufacturing",
    ),
    lead(
        5, "Fieldnote Analytics", "fieldnote.example", "Jonah Adler", "SVP Human Resources",
        {"headcount": 640, "headcount_trend": "decline"},
        "auto_route",
        "Senior HR leader at 640 employees with a declining headcount.",
        "Fieldnote Analytics is shrinking. Headcount is about 640 and no separate layoff count was published.",
        industry="Software",
    ),
    lead(
        6, "Lumenford Retail", "lumenford.example", "Camille Brooks", "CHRO",
        {"headcount": 4100, "recent_layoffs": True, "layoff_count": 900},
        "auto_route",
        "CHRO at 4,100 employees with a large store layoff.",
        "Lumenford Retail cut about 900 roles across stores. Headcount is about 4,100.",
        industry="Retail",
    ),
    lead(
        7, "Pebble Pine Foods", "pebblepine-foods.example", "Andre Wallace", "VP of Human Resources",
        {"headcount": 780, "reorg": True},
        "auto_route",
        "VP of HR at 780 employees during a reorg.",
        "Pebble Pine Foods is in a reorg. Headcount is about 780.",
        industry="Consumer",
    ),
    lead(
        8, "Aster Relay", "asterrelay.example", "Naomi Park", "Head of People",
        {"headcount": 2100, "funding_stage": "Series D", "hiring": True, "headcount_trend": "growth"},
        "auto_route",
        "Head of People at 2,100 employees, hiring after a Series D.",
        "Aster Relay raised a Series D and is hiring. Headcount is about 2,100.",
        industry="Software",
    ),
    lead(
        9, "Westbridge Clinics", "westbridge-clinics.example", "Helen Cho", "VP of Talent Development",
        {"headcount": 2600},
        "auto_route",
        "Talent development leader at 2,600 employees. Bundled research confirms a layoff of about 120 people.",
        "Bundled news notes a layoff of about 120 roles at Westbridge Clinics. The source row did not include the layoff flag.",
        extra={"recent_layoffs": True, "layoff_count": 120},
        industry="Healthcare",
    ),
    lead(
        10, "Summit Parcel", "summitparcel.example", "Luis Ortega", "Head of HR",
        {"headcount": 980, "recent_layoffs": True, "layoff_count": 40, "hiring_freeze": True},
        "auto_route",
        "Head of HR at 980 employees with a hiring freeze and a layoff.",
        "Summit Parcel has a hiring freeze and a layoff of about 40 roles. Headcount is about 980.",
        industry="Logistics",
    ),
    lead(
        11, "Oak Iron Construction", "oakiron.example", "Ruth Keller", "Chief Human Resources Officer",
        {"headcount": 1500, "recent_layoffs": True, "layoff_count": 90},
        "auto_route",
        "Chief HR officer at 1,500 employees after project slowdowns and layoffs.",
        "Oak Iron Construction cut about 90 roles after project slowdowns. Headcount is about 1,500.",
        industry="Construction",
    ),
    lead(
        12, "Nimbus Ledger", "nimbusledger.example", "Samir Patel", "VP People Operations",
        {"funding_stage": "Series B", "hiring": True},
        "auto_route",
        "People operations VP at a Series B company. Bundled research puts headcount at 430, inside the band, and the company is hiring.",
        "Nimbus Ledger is a Series B company and is hiring. Bundled research estimates 430 employees. The export left headcount blank.",
        notes="Headcount was blank in the export.",
        extra={"headcount": 430},
        industry="Financial software",
    ),
    lead(
        13, "Redcedar Hospitality", "redcedar.example", "Fiona Blake", "Director of Learning",
        {"headcount": 3200, "recent_layoffs": True, "layoff_count": 150},
        "auto_route",
        "Learning director at 3,200 employees during layoffs.",
        "Redcedar Hospitality cut about 150 roles. Headcount is about 3,200.",
        industry="Hospitality",
    ),
    lead(
        14, "Halcyon Grid", "halcyon-grid.example", "Walter Sims", "CHRO",
        {"headcount": 2700, "reorg": True, "headcount_trend": "decline"},
        "auto_route",
        "CHRO at 2,700 employees in a reorg with declining headcount.",
        "Halcyon Grid is in a reorg and headcount is declining. Headcount is about 2,700.",
        industry="Energy",
    ),
    lead(
        15, "Kindling Mutual", "kindling-mutual.example", "Teresa Nguyen", "Director of L&D",
        {"headcount": 1900, "hiring": True},
        "auto_route",
        "L&D director at 1,900 employees that is actively hiring.",
        "Kindling Mutual is hiring. Headcount is about 1,900. No layoff was found.",
        industry="Insurance",
    ),
    lead(
        16, "Marlowe Credit Union", "marlowe-cu.example", "Patrick Dean", "Head of Learning and Development",
        {"headcount": 860},
        "human_review",
        "Right buyer and in-band headcount, but no workforce trigger. A person should decide before outreach.",
        "Marlowe Credit Union looks stable. Headcount is about 860. No workforce trigger was found.",
        industry="Financial services",
    ),
    lead(
        17, "Bluehaven Hotels", "bluehaven.example", "Gina Morales", "HR Manager",
        {"headcount": 2200, "recent_layoffs": True, "layoff_count": 300},
        "human_review",
        "Layoffs at an in-band company, but an HR manager usually does not own the program budget.",
        "Bluehaven Hotels cut about 300 roles. The contact is an HR manager. Headcount is about 2,200.",
        industry="Hospitality",
    ),
    lead(
        18, "Copper Finch Tech", "copperfinch.example", "Evan Brooks", "HR Business Partner",
        {"headcount": 540, "funding_stage": "Series A", "hiring": True},
        "human_review",
        "In-band company that is hiring after funding, but the contact is an HR business partner.",
        "Copper Finch Tech raised a Series A and is hiring. Headcount is about 540.",
        industry="Software",
    ),
    lead(
        19, "Sable River Bank", "sableriver.example", "Monica Ellison", "People Partner",
        {"headcount": 3100, "recent_layoffs": True, "layoff_count": 80},
        "human_review",
        "Layoffs at an in-band bank, but a people partner is an influencer rather than the buyer.",
        "Sable River Bank cut about 80 roles. Headcount is about 3,100.",
        industry="Financial services",
    ),
    lead(
        20, "Quarry Software", "quarry.example", "Chris Dalton", "Director",
        {"headcount": 1800, "recent_layoffs": True, "layoff_count": 40},
        "human_review",
        "Layoffs at an in-band company, but the title is only Director, so the buying role is unclear.",
        "Quarry Software lists the contact only as Director. Headcount is about 1,800 and layoffs are flagged.",
        notes="Title came through as Director with no function.",
        industry="Software",
    ),
    lead(
        21, "Vesper Robotics", "vesper-robotics.example", "Anika Rao", "CHRO",
        {"recent_layoffs": True, "layoff_count": 25},
        "human_review",
        "CHRO and layoffs, but headcount is unknown, so the size check is incomplete.",
        "No public headcount was found for Vesper Robotics. Layoffs are flagged on the source row.",
        notes="Headcount was not on the row.",
        industry="Software",
    ),
    lead(
        22, "Little Oak Studio", "littleoak.example", "Ben Carter", "VP of People",
        {"headcount": 42, "recent_layoffs": True, "layoff_count": 5},
        "disqualify",
        "People leader with a small layoff, but 42 employees is below the size where an employer program fits.",
        "Little Oak Studio has about 42 employees and a 5 person layoff.",
        industry="Consumer",
    ),
    lead(
        23, "Continental Apex", "continental-apex.example", "Diane Frost", "CHRO",
        {"headcount": 28000, "recent_layoffs": True, "layoff_count": 2000},
        "human_review",
        "CHRO and a large layoff, but 28,000 employees is outside the stated band and needs a different motion.",
        "Continental Apex has about 28,000 employees and a large layoff. This is above the stated company band.",
        industry="Retail",
    ),
    lead(
        24, "Pathwise Coaching", "pathwise-coaching.example", "Jordan Lee", "VP of People",
        {"headcount": 400, "recent_layoffs": True, "layoff_count": 15},
        "disqualify",
        "The company sells coaching, so it is a competitor rather than a buyer.",
        "Pathwise Coaching sells career coaching. Headcount is about 400.",
        industry="Coaching",
    ),
    lead(
        25, "Campus First", "campusfirst.example", "Tyler Brooks", "Marketing Intern",
        {"headcount": 4000},
        "disqualify",
        "Interns are not buyers for either offer.",
        "Campus First lists the contact as a marketing intern.",
        industry="Education",
    ),
    lead(
        26, "Peak Staffing", "peakstaffing.example", "Nina Shah", "Senior Recruiter",
        {"headcount": 300, "hiring": True},
        "disqualify",
        "A recruiter at a staffing firm is outside the buyer set.",
        "Peak Staffing is a staffing firm. The contact is a recruiter.",
        industry="Staffing",
    ),
    lead(
        27, "Kite Software", "kite-software.example", "Omar Farouk", "Software Engineer",
        {"headcount": 800, "hiring": True},
        "disqualify",
        "An engineer with no transition signal is not a coaching lead.",
        "Kite Software employs the contact as a software engineer. Headcount is about 800.",
        industry="Software",
    ),
    lead(
        28, "Glassmile Dental", "glassmile.example", "Sophie Grant", "Office Manager",
        {"headcount": 35},
        "disqualify",
        "Office manager at a 35 person clinic is outside both profiles.",
        "Glassmile Dental has about 35 employees. The contact is the office manager.",
        industry="Healthcare",
    ),
    lead(
        29, "Highline Freight", "highline-freight.example", "Pete Harmon", "Warehouse Associate",
        {"headcount": 1400, "recent_layoffs": True, "layoff_count": 60},
        "disqualify",
        "A warehouse associate is not the buyer, even when the company has layoffs.",
        "Highline Freight flagged layoffs. The contact is a warehouse associate.",
        industry="Logistics",
    ),
    lead(
        30, "Emberline Labs", "emberline.example", "Rachel Kim", "Student Career Advisor",
        {"headcount": 80},
        "disqualify",
        "A student title is out of profile.",
        "Emberline Labs lists the contact as a student career advisor.",
        industry="Education",
    ),
    lead(
        31, "Helios Apps", "helios-apps.example", "Dana Okonkwo", "Senior Product Manager",
        {"headcount": 600, "career_transition": True, "layoff_affected": True},
        "auto_route",
        "Mid-career product manager with both a transition flag and a personal layoff.",
        "The Helios Apps contact has both a career transition flag and a personal layoff flag.",
        industry="Software",
    ),
    lead(
        32, "Independent", "", "Greg Salinas", "Director of Engineering",
        {"career_transition": True, "layoff_affected": True},
        "human_review",
        "Engineering director in transition after a layoff, but there is no company domain, so identity is thin.",
        "No company domain was provided. The intake form flags a career transition and a personal layoff.",
        email="",
        industry="Unknown",
    ),
    lead(
        33, "Solace Retail", "solace-retail.example", "Maya Chen", "Principal Designer",
        {"headcount": 900, "career_transition": True},
        "human_review",
        "Principal designer with a transition flag only. Possible individual buyer, not enough to auto-enroll.",
        "The Solace Retail contact has a career transition flag and no personal layoff flag.",
        industry="Retail",
    ),
    lead(
        34, "Bramble Health", "bramble-health.example", "Victor Lang", "Senior Manager",
        {"headcount": 1100},
        "disqualify",
        "Senior manager with no transition or layoff signal.",
        "Bramble Health contact is a senior manager with no transition flag. Headcount is about 1,100.",
        industry="Healthcare",
    ),
    lead(
        35, "Brickyard Media", "brickyard-media.example", "Hannah Cole", "VP of Talent Acquisition",
        {"headcount": 2500, "recent_layoffs": True, "layoff_count": 70},
        "human_review",
        "Layoffs at an in-band company, but talent acquisition is adjacent to the buyer and does not own outplacement.",
        "Brickyard Media cut about 70 roles. The contact leads talent acquisition, not learning.",
        industry="Media",
    ),
    lead(
        36, "Fern Data", "fern-data.example", "Owen Price", "Head of Talent Acquisition",
        {"headcount": 900, "funding_stage": "Series A"},
        "human_review",
        "Funded in-band company, but the contact owns recruiting rather than a career program.",
        "Fern Data raised a Series A. The contact leads talent acquisition. Headcount is about 900.",
        industry="Software",
    ),
    lead(
        37, "Northstar Goods", "northstar-goods.example", "Alex Rivera", "",
        {"headcount": 1500},
        "human_review",
        "In-band company, but the title is missing, so nobody can tell who the buyer is.",
        "Northstar Goods row is missing a title. Headcount is about 1,500.",
        notes="Spreadsheet row was missing a title.",
        industry="Consumer",
    ),
    lead(
        38, "Cobalt Mining", "cobalt-mining.example", "Irene Walsh", "Chief Learning Officer",
        {"headcount": 4500, "recent_layoffs": True, "layoff_count": 250},
        "auto_route",
        "Chief learning officer at 4,500 employees during a 250 person layoff.",
        "Cobalt Mining cut about 250 roles. Headcount is about 4,500.",
        industry="Energy",
    ),
    lead(
        39, "Yellowbird Airlines", "yellowbird.example", "Tomo Abe", "SVP People",
        {"headcount": 5000, "recent_layoffs": True, "layoff_count": 300},
        "auto_route",
        "SVP People at 5,000 employees, the top of the band, with layoffs.",
        "Yellowbird Airlines has about 5,000 employees and a layoff. This sits on the top edge of the band.",
        industry="Transportation",
    ),
    lead(
        40, "Birch and Bond Insurance", "birchbond.example", "Patricia Nguyen", "Director of Human Resources",
        {"headcount": 199, "recent_layoffs": True, "layoff_count": 20},
        "human_review",
        "HR director with layoffs, but 199 employees is just outside the band.",
        "Birch and Bond Insurance has 199 employees and a layoff. This sits just under the band.",
        industry="Insurance",
    ),
    lead(
        41, "Pond and Pine Outplacement", "pondpine-outplacement.example", "Carla Diaz", "Director of L&D",
        {"headcount": 800},
        "disqualify",
        "The company sells outplacement, so it is a competitor rather than a buyer.",
        "Pond and Pine Outplacement sells outplacement services.",
        industry="Outplacement",
    ),
    lead(
        42, "Lantern Bio", "lantern-bio.example", "Miles Carter", "CHRO",
        {"headcount": 120, "recent_layoffs": True, "layoff_count": 12},
        "human_review",
        "CHRO with layoffs, but 120 employees is under the band.",
        "Lantern Bio has about 120 employees and a layoff.",
        industry="Healthcare",
    ),
    lead(
        43, "Maple Street Clinic", "maplestreet.example", "Nora Patel", "People Operations Coordinator",
        {"headcount": 600, "recent_layoffs": True, "layoff_count": 15},
        "disqualify",
        "A people operations coordinator is not the buyer.",
        "Maple Street Clinic contact is a people operations coordinator.",
        industry="Healthcare",
    ),
    lead(
        44, "Silverline Devices", "silverline-devices.example", "Audrey Lin", "People Experience Lead",
        {"headcount": 2200, "recent_layoffs": True, "layoff_count": 200},
        "auto_route",
        "People Experience Lead at 2,200 employees owns the employee experience budget, and the company laid off about 200 people.",
        "Silverline Devices cut about 200 roles. The contact leads people experience. Headcount is about 2,200.",
        notes="Owns the employee experience budget and is the likely buyer for outplacement.",
        industry="Hardware",
    ),
    lead(
        45, "Hartwell Industrial", "hartwell.example", "Simon Blake", "Chief of Staff",
        {"headcount": 1500, "recent_layoffs": True, "layoff_count": 80},
        "human_review",
        "Chief of Staff at 1,500 employees during layoffs may run the response, but may not own the budget.",
        "Hartwell Industrial cut about 80 roles. The contact is chief of staff. Headcount is about 1,500.",
        notes="Runs the layoff response for the CEO, but the title is not an HR title.",
        industry="Manufacturing",
    ),
    lead(
        46, "Juniper Payments", "juniper-payments.example", "Leila Haddad", "Head of People",
        {"headcount": 200, "funding_stage": "Seed", "hiring": True},
        "auto_route",
        "Head of People at 200 employees, the bottom of the band, with funding and hiring.",
        "Juniper Payments has 200 employees, raised a seed round, and is hiring.",
        industry="Financial services",
    ),
    lead(
        47, "Arclight Media", "arclight-media.example", "Chris Poon", "Director of Engineering",
        {"headcount": 220},
        "disqualify",
        "Engineering director with no transition or layoff signal.",
        "Arclight Media contact is an engineering director with no transition flag. Headcount is about 220.",
        industry="Media",
    ),
    lead(
        48, "Vela Hospitals", "vela-hospitals.example", "Margaret Cho", "VP of HR",
        {"headcount": 8000, "recent_layoffs": True, "layoff_count": 500},
        "human_review",
        "VP of HR with layoffs, but 8,000 employees is above the band.",
        "Vela Hospitals has about 8,000 employees and a layoff.",
        industry="Healthcare",
    ),
    lead(
        49, "Keystone Retail Group", "keystone-retail.example", "Adam Wright", "Chief People Officer",
        {"headcount": 15000, "reorg": True},
        "human_review",
        "Chief people officer during a reorg, but 15,000 employees is above the band.",
        "Keystone Retail Group has about 15,000 employees and a reorg.",
        industry="Retail",
    ),
    lead(
        50, "Open Road Logistics", "openroad.example", "Sandra Kim", "Learning Manager",
        {"headcount": 2700, "recent_layoffs": True, "layoff_count": 110},
        "human_review",
        "In-band company with layoffs, but a learning manager is an influencer rather than the buyer.",
        "Open Road Logistics cut about 110 roles. The contact is a learning manager. Headcount is about 2,700.",
        industry="Logistics",
    ),
]


def main():
    if len(LEADS) != 50:
        raise SystemExit(f"expected 50 leads, found {len(LEADS)}")
    leads_out = []
    labels = []
    enrichment = []
    for item in LEADS:
        lead_id = f"lead_{item['num']:03d}"
        record = {
            "id": lead_id,
            "company": item["company"],
            "domain": item["domain"],
            "person_name": item["person_name"],
            "title": item["title"],
            "email": item["email"],
            "signals": item["signals"],
        }
        if item["notes"]:
            record["notes"] = item["notes"]
        leads_out.append(record)
        labels.append(
            {
                "id": lead_id,
                "expected_tier": item["expected"],
                "rationale": item["rationale"],
            }
        )
        enrich = {
            "lead_id": lead_id,
            "industry": item["industry"],
            "research_summary": item["summary"],
            "sources": ["mock:bundled"],
        }
        if item["domain"]:
            enrich["domain"] = item["domain"]
        if item["extra"]:
            enrich["signals"] = item["extra"]
        enrichment.append(enrich)

    data = ROOT / "data"
    data.mkdir(exist_ok=True)
    (data / "leads.json").write_text(json.dumps(leads_out, indent=2) + "\n")
    (data / "golden.json").write_text(
        json.dumps({"version": 1, "labels": labels}, indent=2) + "\n"
    )
    (data / "enrichment.json").write_text(json.dumps(enrichment, indent=2) + "\n")
    print(f"wrote {len(leads_out)} leads")


if __name__ == "__main__":
    main()
