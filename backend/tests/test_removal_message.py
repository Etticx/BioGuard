"""The message that tells a reporter their plant was removed; synthetic records only."""
import pytest
from field_clock import field_today
from test_reporting import assignment, setup, submit
from test_restoration import assigned, evidence
from test_upcoming_followup import approved, findings, ready
from test_workflow import accept, review, verify

MESSAGE = "Good news! The plant you reported has been removed."


def news(client, who):
    return [item for item in client.get("/notifications", headers=who).json() if item["message"] == MESSAGE]


def seen(client, report, who):
    return client.get("/reports/" + report["id"], headers=who).json()


def test_reporter_is_told_only_after_management_approves_the_removal(setup):
    client, ground, management, *_ = setup
    report = ready(setup)
    assert news(client, ground) == [] and seen(client, report, ground)["removal"] is None
    assert verify(client, management, report).status_code == 200
    [message] = news(client, ground)
    assert message["report_id"] == report["id"] and message["read_at"] is None
    shown = seen(client, report, ground)
    assert shown["removal"] == {"species": report["work_items"][-1]["confirmed_species"], "removed_on": str(field_today())}
    assert shown["work_items"] == []


def test_message_is_personal_and_stays_closed_once_read(setup):
    client, ground, management, _, _, _, ecology, _ = setup
    report = approved(setup)
    assert news(client, management) == [] and news(client, ecology) == []
    [message] = news(client, ground)
    assert client.post(f"/notifications/{message['id']}/read", headers=ecology).status_code == 404
    assert client.post(f"/notifications/{message['id']}/read", headers=ground).status_code == 204
    assert news(client, ground)[0]["read_at"]


def test_a_teammate_can_see_the_report_but_is_not_told(setup):
    client, ground, management, *_ = setup
    report = approved(setup)
    store = setup[5].state.records
    team = client.get("/auth/me", headers=ground).json()["team_id"]
    store.add_user("teammate", "synthetic-password", "Teammate", "ground", team)
    token = client.post("/auth/login", json={"username": "teammate", "password": "synthetic-password"}).json()["token"]
    teammate = {"Authorization": "Bearer " + token}
    assert news(client, teammate) == [] and seen(client, report, teammate)["removal"] is None


def test_partial_removal_corrections_and_reopening_send_nothing(setup):
    client, ground, management, *_ = setup
    report = assigned(setup)
    partial = evidence(setup, report, stage="removal", two=False).json()
    assert news(client, ground) == [] and seen(client, report, ground)["removal"] is None
    done = evidence(setup, partial, stage="replanting", key="planting_evidence", two=False).json()
    returned = verify(client, management, done, decision="corrections").json()
    assert news(client, ground) == [] and seen(client, report, ground)["removal"] is None
    again = evidence(setup, returned, key="corrected_evidence").json()
    assert verify(client, management, again, decision="reopen").status_code == 200
    assert news(client, ground) == [] and seen(client, report, ground)["removal"] is None


@pytest.mark.parametrize("regrowth,still_removed", [("no", True), ("unknown", True), ("yes", False)])
def test_regrowth_takes_the_removal_result_back(setup, regrowth, still_removed):
    client, ground, _, _, _, _, ecology, _ = setup
    report = accept(client, ecology, approved(setup))
    assert findings(setup, report, regrowth=regrowth).status_code == 200
    removal = seen(client, report, ground)["removal"]
    assert bool(removal["removed_on"]) is still_removed and removal["species"] == report["work_items"][0]["confirmed_species"]
    assert bool(news(client, ground)) is still_removed


def second_removal(setup, species, regrowth="no"):
    """A follow-up leads to another removal, which Ecology finishes."""
    client, _, management, _, team, _, ecology, _ = setup
    report = accept(client, ecology, approved(setup))
    found = findings(setup, report, two=True, regrowth=regrowth, other_invasive="yes", finding_latitude=3.1807, finding_longitude=101.5091)
    assert found.status_code == 200, found.text
    plan = assignment(team, found.json()["revision"], work_type="restoration", confirmed_species=species)
    opened = verify(client, management, found.json(), next_plan=plan)
    assert opened.status_code == 200, opened.text
    return opened.json()


FIRST = "Leucaena leucocephala"


@pytest.mark.parametrize("species,regrowth,same_plant", [(FIRST, "yes", True), (FIRST, "no", False), ("Another plant", "no", False)])
def test_a_second_removal_is_news_only_for_the_reported_plant(setup, species, regrowth, same_plant):
    client, ground, management, _, _, _, ecology, _ = setup
    report = second_removal(setup, species, regrowth)
    assert bool(seen(client, report, ground)["removal"]["removed_on"]) is not same_plant
    done = evidence(setup, accept(client, ecology, report), key="second_removal_evidence")
    assert done.status_code == 200, done.text
    assert verify(client, management, done.json()).status_code == 200
    assert len(news(client, ground)) == (2 if same_plant else 1)
    assert seen(client, report, ground)["removal"] == {"species": FIRST, "removed_on": str(field_today())}


@pytest.mark.parametrize("species", [FIRST, "Another plant"])
def test_regrowth_of_a_nearby_plant_keeps_the_news(setup, species):
    client, ground, management, _, _, _, ecology, _ = setup
    report = accept(client, ecology, second_removal(setup, species))
    done = evidence(setup, report, key="second_removal_evidence").json()
    visit = accept(client, ecology, verify(client, management, done, next_visit_on=str(field_today())).json())
    found = findings(setup, {**visit, "work_items": visit["work_items"][-1:]}, regrowth="yes", request_key="nearby_plant_findings")
    assert found.status_code == 200, found.text
    assert len(news(client, ground)) == 1 and seen(client, report, ground)["removal"]["removed_on"]


def test_removal_followed_by_planting_sends_one_message(setup):
    client, ground, management, _, team, _, ecology, _ = setup
    report = accept(client, ecology, review(client, management, submit(client, ground).json(), team))
    done = evidence(setup, report, stage="removal", two=False).json()
    plan = assignment(team, done["revision"], work_type="replanting")
    planting = verify(client, management, done, next_plan=plan).json()
    assert len(news(client, ground)) == 1 and seen(client, report, ground)["removal"]["removed_on"]
    done = evidence(setup, accept(client, ecology, planting), stage="replanting", key="planting_evidence", two=False).json()
    assert verify(client, management, done).status_code == 200
    assert len(news(client, ground)) == 1


def test_another_removal_ordered_at_approval_sends_nothing_yet(setup):
    client, ground, management, _, team, _, ecology, _ = setup
    report = accept(client, ecology, review(client, management, submit(client, ground).json(), team))
    done = evidence(setup, report, stage="removal", two=False).json()
    assert verify(client, management, done, next_plan=assignment(team, done["revision"])).status_code == 200
    assert news(client, ground) == [] and seen(client, report, ground)["removal"]["removed_on"] is None


def test_reopening_withdraws_the_news_until_the_plant_is_removed_again(setup):
    client, ground, management, _, team, _, ecology, _ = setup
    report = accept(client, ecology, review(client, management, submit(client, ground).json(), team))
    closed = verify(client, management, evidence(setup, report, stage="removal", two=False).json()).json()
    assert len(news(client, ground)) == 1
    body = {"revision": closed["revision"], "decision": "reopen", "notes": "Check the site again."}
    reopened = client.post(f"/reports/{report['id']}/review", headers=management, json=body)
    assert reopened.status_code == 200, reopened.text
    inspected = review(client, management, reopened.json(), team, work_type="inspection")
    assert news(client, ground) == [] and seen(client, inspected, ground)["removal"]["removed_on"] is None


def test_reopening_from_a_follow_up_withdraws_the_news(setup):
    client, ground, management, _, team, _, ecology, _ = setup
    found = findings(setup, accept(client, ecology, approved(setup))).json()
    reopened = verify(client, management, found, decision="reopen")
    assert reopened.status_code == 200, reopened.text
    inspected = review(client, management, reopened.json(), team, work_type="inspection")
    assert news(client, ground) == [] and seen(client, inspected, ground)["removal"]["removed_on"] is None


def test_news_held_back_is_sent_when_the_other_job_changes_plant(setup):
    client, ground, management, _, team, _, ecology, _ = setup
    report = accept(client, ecology, review(client, management, submit(client, ground).json(), team))
    done = evidence(setup, report, stage="removal", two=False).json()
    held = verify(client, management, done, next_plan=assignment(team, done["revision"])).json()
    assert news(client, ground) == []
    for species in ("Another plant", "A third plant"):
        job = held["work_items"][-1]
        changed = client.post(f"/reports/{report['id']}/work/{job['id']}/revise", headers=management,
                             json=assignment(team, job["revision"], confirmed_species=species))
        assert changed.status_code == 200, changed.text
        held = changed.json()
        assert len(news(client, ground)) == 1


def test_many_newer_updates_do_not_push_out_unread_news(setup):
    client, ground, management, *_ = setup
    report = approved(setup)
    store, team = setup[5].state.records, client.get("/auth/me", headers=ground).json()["team_id"]
    with store.connect() as db:
        for number in range(120):
            store.emit(db, f"synthetic_{number}", None, "Synthetic update.", team_id=team)
    [message] = news(client, ground)
    updates = client.get("/notifications", headers=ground).json()
    assert len(updates) == 100 and updates[-1]["id"] == message["id"]
