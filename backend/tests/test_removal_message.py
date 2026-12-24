"""The message that tells a reporter their plant was removed; synthetic records only."""
import pytest
from field_clock import field_today
from test_reporting import setup
from test_restoration import assigned, evidence
from test_upcoming_followup import approved, findings, ready
from test_workflow import accept, verify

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
    assert bool(seen(client, report, ground)["removal"]) is still_removed
