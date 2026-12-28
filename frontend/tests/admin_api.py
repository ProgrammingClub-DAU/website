"""The club API, faked inside the browser, for testing the admin without an account.

Every person and event here is invented. Reads come from `FakeApi.data`, keyed by
path; anything that writes is recorded in `FakeApi.writes` and succeeds.
"""

import base64
import json
import re
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import unquote, urlparse


def utc(**ago):
    return (datetime.now(timezone.utc) - timedelta(**ago)).strftime("%Y-%m-%dT%H:%M:%S")


def day(offset=0):
    return (datetime.now() + timedelta(days=offset)).strftime("%Y-%m-%d")


NAMES = ["Asha Rao", "Vikram Shah", "Neel Joshi", "Tara Iyer", "Kabir Nair", "Meera Desai", "Rohan Patel", "Isha Mehta"]
ROLES = ["CONVENOR", "CORE", "BATCH_REPRESENTATIVE"] + ["STUDENT"] * 5

MEMBERS = [
    {
        "id": 100 + i, "name": name, "email": f"20240100{i}@example.test", "avatarUrl": None,
        "phoneNumber": None if i % 3 == 0 else f"900000000{i}", "codeforcesHandle": None if i == 4 else f"cf_{i}",
        "rating": None if i == 4 else 900 + i * 210, "leetcodeHandle": f"lc_{i}" if i % 2 else None,
        "leetcodeRating": 1500 + i * 40 if i % 2 else None, "clubRole": ROLES[i], "batchYear": 2026 + i % 3,
        "academicYear": [None, "FIRST_YEAR", "SECOND_YEAR_ONWARDS"][i % 3], "profileComplete": i % 3 != 0,
        "role": "ROLE_ADMIN" if i == 0 else "ROLE_USER",
    }
    for i, name in enumerate(NAMES)
]


def lookup(m):
    return {**m, "cfRating": m["rating"], "codechefUrl": None, "atcoderUrl": None, "githubUrl": None, "linkedinUrl": None}


def event(id, title, status, offset, **more):
    return {
        "id": id, "title": title, "description": "Bring a laptop.", "eventDate": f"{day(offset)}T18:30:00",
        "location": "Lab 110", "status": status, "coverImageUrl": None, "eventType": "IPC", "codeforcesContestUrl": None,
        "showContestLink": False, "showWinners": False, "showAttendeeCount": False, "createdByName": "Asha Rao",
        "createdAt": utc(days=20), "registrationCount": 3, **more,
    }


EVENTS = [
    event(1, "Spring round", "UPCOMING", 5),
    event(2, "Autumn round", "COMPLETED", -40, showWinners=True),
    event(3, "Graph lecture", "UPCOMING", -9, eventType="LECTURE"),
]


def attendee(m):
    return {**lookup(m), "userId": m["id"], "hasPhone": bool(m["phoneNumber"]), "addedAt": utc(minutes=12)}


def cp_row(m, i):
    return {
        "userId": m["id"], "name": m["name"], "email": m["email"], "avatarUrl": None,
        "codeforcesHandle": m["codeforcesHandle"], "leetcodeHandle": m["leetcodeHandle"], "batchYear": m["batchYear"],
        "profileBatchYear": m["batchYear"], "addedAt": utc(days=60), "cfSolved7d": i * 3, "cfSolved30d": i * 9,
        "cfSolvedAll": 80 + i, "lcSolved7d": i if m["leetcodeHandle"] else None, "lcSolved30d": None, "lcSolvedAll": None,
        "cfRating": m["rating"], "cfRatingChange30d": 40 - i * 15, "lcRating": m["leetcodeRating"],
        "lcRatingChange30d": None, "contests30d": i, "lastActiveOn": day(-i * 3) if i else None, "hasNotes": i == 1,
    }


CP_ROWS = [cp_row(m, i) for i, m in enumerate(MEMBERS[:6])]

SYNC_STATUS = {"CF_RATINGS": "HEALTHY", "LC_CONTESTS": "FAILING", "LC_TOTALS": "STALE", "CF_SUBMISSIONS": "RUNNING"}
SYNC_JOBS = [
    "CF_RATINGS", "CF_SUBMISSIONS", "CF_CONTESTS", "LC_RATINGS", "LC_CONTESTS",
    "LC_TOTALS", "CF_PROBLEMSET", "EXTERNAL_CONTESTS", "CLUB_CONTEST",
]


def sync_health(job):
    status = SYNC_STATUS.get(job, "HEALTHY")
    failing = status == "FAILING"
    return {
        "job": job, "status": status, "startedAt": utc(hours=3), "finishedAt": utc(hours=2), "membersOk": 90,
        "membersFailed": 12 if failing else 0, "errorSample": "HTTP 429 from LeetCode" if failing else None,
        "lastSuccessfulRun": utc(days=2), "stale": status == "STALE", "running": status == "RUNNING",
    }


POST = {
    "id": 40, "title": "Two pointers, slowly", "slug": "two-pointers", "content": "# Idea\n\nMove the *slower* one.",
    "authorName": "Neel Joshi", "authorId": 102, "tags": "two pointers, arrays", "published": False,
    "createdAt": utc(days=2), "updatedAt": None, "status": "PENDING_REVIEW", "publishedAt": None, "commentCount": 0,
    "readMinutes": 3, "reviewNote": None, "submittedAt": utc(days=1),
}

DATA = {
    "/api/users/profile": {**MEMBERS[0], "platformStats": [], "ratingHistory": [], "activityData": []},
    "/api/users/all": MEMBERS,
    "/api/users/lookup": [lookup(MEMBERS[6])],
    "/api/events": EVENTS,
    "/api/events/1": {**EVENTS[0], "photos": [], "winners": [], "attendeeCount": 3},
    "/api/events/1/attendees": [attendee(m) for m in MEMBERS[:3]],
    "/api/events/1/registrations": [
        {"id": i, "userId": m["id"], "name": m["name"], "email": m["email"], "phoneNumber": m["phoneNumber"],
         "clubRole": m["clubRole"], "registeredAt": utc(days=1), "alreadyAttending": i == 0}
        for i, m in enumerate(MEMBERS[2:6])
    ],
    r"/api/events/\d+/photos": [],
    "/api/gallery/members/batches": [2027],
    "/api/gallery/members": [],
    "/api/club-contests": [{
        "id": 7, "cfContestId": 724781, "kind": "GYM", "name": "Autumn round", "startsAt": utc(days=40), "endsAt": utc(days=39),
        "durationSeconds": 7200, "seasonId": 1, "seasonName": "2026-27", "lastSyncedAt": utc(hours=5), "participantCount": 31,
        "url": "https://codeforces.com/gym/724781",
    }],
    "/api/seasons": [{"id": 1, "name": "2026-27", "startsOn": "2026-08-01", "endsOn": "2027-04-30", "countBest": 5, "contestCount": 1}],
    r"/api/awards/weekly/[\d-]+": [
        {"id": i, "weekStart": day(-7), "awardType": kind, "userId": 100 + i, "userName": NAMES[i], "codeforcesHandle": f"cf_{i}",
         "avatarUrl": None, "metricValue": 40 * (i + 1), "platform": "CODEFORCES", "computedAt": utc(days=1)}
        for i, kind in enumerate(["CODER_OF_THE_WEEK", "MOST_SOLVED", "BIGGEST_RATING_JUMP"])
    ],
    "/api/blogs/review-queue": [POST],
    "/api/hall-of-fame": [{
        "id": 5, "heading": "Rank 42 at a regional", "subheading": "Asha, Vikram and Neel", "details": None, "achievedOn": "2026-10-04",
        "links": [{"label": "Ranklist", "url": "https://example.test/ranklist"}], "photos": [], "createdAt": utc(days=9), "updatedAt": utc(days=9),
    }],
    "/api/admin/cp-group/members": CP_ROWS,
    "/api/admin/cp-group/members/101": {
        "summary": CP_ROWS[1], "notes": "Strong in greedy.", "notesUpdatedAt": utc(days=3), "notesUpdatedBy": "Asha Rao", "addedBy": "Asha Rao",
        "daily": [{"date": day(i - 29), "codeforces": i % 4, "leetcode": i % 3} for i in range(30)],
        "contests": [{"platform": "CODEFORCES", "contestName": f"Round {i}", "startedAt": utc(days=i * 9), "rated": True, "rank": 900,
                      "oldRating": 1200 - i * 20, "newRating": 1220 - i * 20} for i in range(4)],
        "recentSolves": [{"problemKey": "1900A", "name": "Cover in water", "rating": 800, "solvedAt": utc(days=1), "url": None}],
    },
    r"/api/stats/users/\d+/topics": {"userId": 101, "reason": "NO_CODEFORCES_HANDLE", "totalCountedSolves": 0, "topics": []},
    # These two answer without the usual envelope.
    "/api/admin/sync/health": [sync_health(job) for job in SYNC_JOBS],
    "/api/admin/sync/runs": [
        {"id": 90 + i, "job": job, "startedAt": utc(hours=3 + i), "finishedAt": utc(hours=2 + i), "membersOk": 90,
         "membersFailed": i, "errorSample": "HTTP 429 from LeetCode" if i else None}
        for i, job in enumerate(["CF_RATINGS", "LC_CONTESTS"])
    ],
}


class FakeApi:
    def __init__(self, role="ROLE_ADMIN"):
        self.role = role
        self.data = dict(DATA)
        self.writes = []

    def attach(self, context):
        claims = base64.urlsafe_b64encode(json.dumps({"iat": int(time.time()), "exp": int(time.time()) + 5 * 86400}).encode())
        user = {
            "id": 100, "email": "202401000@example.test", "fullName": "Asha Rao", "role": self.role, "codeforcesHandle": "cf_0",
            "clubRole": "CONVENOR", "batchYear": 2026, "leetcodeHandle": None, "phoneNumber": None, "avatarUrl": None,
        }
        session = {"state": {"user": user, "role": self.role, "isAuthenticated": True,
                             "token": f"e30.{claims.decode().rstrip('=')}.x"}, "version": 1}
        context.add_init_script(f"localStorage.setItem('cpclub-auth', {json.dumps(json.dumps(session))})")
        context.route(re.compile(r"^https?://[^/]+/api/"), self._answer)
        # Neither is needed, and both are somebody else's.
        context.route(re.compile(r"cloudinary\.com|google\.com|gstatic\.com"), lambda route: route.abort())

    def _answer(self, route):
        request = route.request
        path = unquote(urlparse(request.url).path)
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*, Authorization",
                   "Access-Control-Allow-Methods": "*, PUT, PATCH, DELETE"}
        if request.method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        if request.method != "GET":
            body = request.post_data_json if request.post_data else None
            self.writes.append((request.method, path, body))
            data = {"id": 999, "name": "New round", "added": 1, "moved": 0, "uploadedAt": utc(), "winners": [], "photos": [], **(body or {})}
            return route.fulfill(headers=headers, json={"success": True, "message": "", "data": data})
        if path == "/api/users/profile":
            data = {**self.data[path], "role": self.role}
        else:
            data = next((v for k, v in self.data.items() if re.fullmatch(k, path)), None)
        if data is None:
            return route.fulfill(status=404, headers=headers, json={"success": False, "message": "Not found", "data": None})
        bare = path.startswith("/api/admin/sync/")
        return route.fulfill(headers=headers, json=data if bare else {"success": True, "message": "", "data": data})
