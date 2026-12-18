import { sql } from "./db";
import { createId } from "./ids";

type Viewer = { sub: string; email: string; name: string };

const seeded = globalThis as unknown as { aetherSeeded?: Set<string> };

export async function ensureDemoWorkspace(viewer: Viewer) {
  seeded.aetherSeeded ??= new Set();

  const membership = await sql<{ workspace_id: string }>(
    `select workspace_id from workspace_members
     where user_sub = $1 and status = 'active'
     order by created_at asc limit 1`,
    [viewer.sub],
  );
  if (membership[0]) {
    seeded.aetherSeeded.add(viewer.sub);
    return membership[0].workspace_id;
  }

  const invite = await sql<{ id: string; workspace_id: string }>(
    `select id, workspace_id from workspace_members
     where lower(email) = lower($1) and status = 'invited'
     order by created_at asc limit 1`,
    [viewer.email],
  );
  if (invite[0]) {
    await sql(
      `update workspace_members
       set user_sub = $1, name = $2, status = 'active'
       where id = $3 and status = 'invited'`,
      [viewer.sub, viewer.name, invite[0].id],
    );
    seeded.aetherSeeded.add(viewer.sub);
    return invite[0].workspace_id;
  }

  if (seeded.aetherSeeded.has(viewer.sub)) {
    const existing = await sql<{ id: string }>(
      `select id from workspaces where owner_sub = $1 limit 1`,
      [viewer.sub],
    );
    if (existing[0]) return existing[0].id;
  }

  const existing = await sql<{ id: string }>(
    `select id from workspaces where owner_sub = $1 limit 1`,
    [viewer.sub],
  );
  if (existing[0]) {
    seeded.aetherSeeded.add(viewer.sub);
    return existing[0].id;
  }

  const workspaceId = createId();
  const slug = `aether-${viewer.sub.replace(/[^a-z0-9]/gi, "").slice(-8) || "demo"}-${workspaceId.slice(0, 6)}`;

  try {
    await sql(
      `insert into workspaces (id, owner_sub, name, slug, company_size, industry, onboarding_step)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [workspaceId, viewer.sub, "Aether Demo", slug, "51-200", "SaaS", 6],
    );
  } catch {
    // Concurrent first loads can race the unique owner/slug insert — reuse the winner.
    const raced = await sql<{ id: string }>(
      `select id from workspaces where owner_sub = $1 limit 1`,
      [viewer.sub],
    );
    if (raced[0]) {
      seeded.aetherSeeded.add(viewer.sub);
      return raced[0].id;
    }
    throw new Error("Failed to create workspace");
  }

  await sql(
    `insert into workspace_members (id, workspace_id, user_sub, email, name, role, status)
     values ($1,$2,$3,$4,$5,'owner','active')`,
    [createId(), workspaceId, viewer.sub, viewer.email, viewer.name],
  );

  await sql(
    `insert into settings (workspace_id) values ($1)`,
    [workspaceId],
  );

  const teammates = [
    { name: "Maya Chen", email: "maya@aether.demo", role: "admin" },
    { name: "Jordan Blake", email: "jordan@aether.demo", role: "member" },
    { name: "Sam Rivera", email: "sam@aether.demo", role: "viewer" },
  ];
  for (const t of teammates) {
    await sql(
      `insert into workspace_members (id, workspace_id, user_sub, email, name, role, status)
       values ($1,$2,$3,$4,$5,$6,'active')`,
      [createId(), workspaceId, `demo:${t.email}`, t.email, t.name, t.role],
    );
  }

  const contacts = [
    ["alex@northwind.io", "Alex", "Nguyen", "Northwind", "VP Sales", 82, ["enterprise", "warm"]],
    ["priya@lumen.co", "Priya", "Shah", "Lumen", "Head of Growth", 91, ["priority"]],
    ["chris@orbit.dev", "Chris", "Patel", "Orbit", "Founder", 74, ["startup"]],
    ["elena@harbor.ai", "Elena", "Rossi", "Harbor AI", "CRO", 88, ["enterprise"]],
    ["mike@stackline.com", "Mike", "Torres", "Stackline", "Marketing Lead", 63, ["nurture"]],
    ["hana@brightpath.io", "Hana", "Kim", "Brightpath", "CEO", 95, ["priority", "demo"]],
    ["leo@canvas.app", "Leo", "Martin", "Canvas", "CTO", 70, ["technical"]],
    ["nina@folio.studio", "Nina", "Brooks", "Folio", "Partnerships", 68, ["partner"]],
  ] as const;

  const contactIds: string[] = [];
  for (const c of contacts) {
    const id = createId();
    contactIds.push(id);
    await sql(
      `insert into contacts (id, workspace_id, email, first_name, last_name, company, title, lead_score, tags, last_contacted_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9, now() - make_interval(days => $10::int))`,
      [id, workspaceId, c[0], c[1], c[2], c[3], c[4], c[5], c[6], Math.floor(Math.random() * 12) + 1],
    );
  }

  const pipelineId = createId();
  await sql(`insert into pipelines (id, workspace_id, name) values ($1,$2,'Sales Pipeline')`, [
    pipelineId,
    workspaceId,
  ]);
  const stages = [
    ["New", "#64748b"],
    ["Qualified", "#3b82f6"],
    ["Proposal", "#8b5cf6"],
    ["Negotiation", "#f59e0b"],
    ["Won", "#10b981"],
  ];
  const stageIds: string[] = [];
  for (let i = 0; i < stages.length; i++) {
    const id = createId();
    stageIds.push(id);
    await sql(
      `insert into pipeline_stages (id, pipeline_id, name, position, color) values ($1,$2,$3,$4,$5)`,
      [id, pipelineId, stages[i][0], i, stages[i][1]],
    );
  }

  const deals = [
    ["Northwind expansion", 0, 4200000, 40],
    ["Lumen annual", 2, 8900000, 65],
    ["Harbor AI pilot", 1, 1500000, 35],
    ["Brightpath enterprise", 3, 12500000, 80],
    ["Orbit starter", 0, 480000, 25],
  ] as const;
  for (let i = 0; i < deals.length; i++) {
    await sql(
      `insert into deals (id, workspace_id, pipeline_id, stage_id, contact_id, title, value_cents, probability, owner_name)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        createId(),
        workspaceId,
        pipelineId,
        stageIds[deals[i][1]],
        contactIds[i],
        deals[i][0],
        deals[i][2],
        deals[i][3],
        viewer.name,
      ],
    );
  }

  const campaignId = createId();
  await sql(
    `insert into campaigns (id, workspace_id, name, status, goal, sent_count, open_count, reply_count, bounce_count, started_at)
     values ($1,$2,'Q1 Enterprise Outreach','active','Book 40 demos',1284,612,94,18, now() - interval '12 days')`,
    [campaignId, workspaceId],
  );
  await sql(
    `insert into campaigns (id, workspace_id, name, status, goal, sent_count, open_count, reply_count, bounce_count)
     values ($1,$2,'Product Launch Warmup','draft','Announce AI studio',0,0,0,0)`,
    [createId(), workspaceId],
  );
  await sql(
    `insert into campaigns (id, workspace_id, name, status, goal, sent_count, open_count, reply_count, bounce_count, started_at)
     values ($1,$2,'Partner Co-marketing','paused','Secure 8 partners',420,188,31,6, now() - interval '28 days')`,
    [createId(), workspaceId],
  );

  const sequenceId = createId();
  await sql(
    `insert into sequences (id, workspace_id, campaign_id, name, status) values ($1,$2,$3,'Enterprise 4-touch','active')`,
    [sequenceId, workspaceId, campaignId],
  );
  const steps = [
    ["email", "Quick idea for {{company}}", "Hi {{first_name}},\n\nNoticed {{company}} is scaling outbound. Teams like yours use Aether to cut reply time by ~40% while keeping brand voice.\n\nOpen to a 15-min walkthrough this week?", 0],
    ["wait", null, null, 2],
    ["email", "Re: idea for {{company}}", "Following up with a short case study from Harbor AI — they booked 22 demos in 3 weeks with the same sequence pattern.\n\nWorth a look?", 0],
    ["wait", null, null, 3],
    ["email", "Should I close the loop?", "Happy to pause outreach if timing is off. If helpful, I can share a personalized strategy brief for {{company}}.", 0],
  ] as const;
  for (let i = 0; i < steps.length; i++) {
    await sql(
      `insert into sequence_steps (id, sequence_id, position, step_type, subject, body, wait_days)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [createId(), sequenceId, i, steps[i][0], steps[i][1], steps[i][2], steps[i][3]],
    );
  }

  await sql(
    `insert into email_accounts (id, workspace_id, email, display_name, provider, status, daily_limit, sent_today, health_score)
     values
     ($1,$2,'outreach@aether.demo',$3,'demo','connected',50,18,92),
     ($4,$2,'growth@aether.demo','Growth Aether','gmail','warming',30,9,78),
     ($5,$2,'partners@aether.demo','Partners','outlook','connected',40,22,88)`,
    [createId(), workspaceId, viewer.name, createId(), createId()],
  );

  await sql(
    `insert into domains (id, workspace_id, domain, status, spf, dkim, dmarc, reputation)
     values
     ($1,$2,'aether.demo','verified',true,true,true,91),
     ($3,$2,'mail.aether.demo','pending',true,false,false,62)`,
    [createId(), workspaceId, createId()],
  );

  const threadData = [
    {
      contact: 0,
      subject: "Re: Q1 outbound plan",
      status: "open",
      priority: "urgent",
      folder: "inbox",
      unread: true,
      summary: "Alex asks for a pricing sheet and timeline for a 10-seat pilot.",
    },
    {
      contact: 1,
      subject: "Demo follow-up — Lumen",
      status: "open",
      priority: "high",
      folder: "inbox",
      unread: true,
      summary: "Priya liked the AI studio. Needs security questionnaire before next step.",
    },
    {
      contact: 2,
      subject: "Orbit — technical questions",
      status: "open",
      priority: "normal",
      folder: "inbox",
      unread: false,
      summary: "Chris wants SSO details and audit log export.",
    },
    {
      contact: 3,
      subject: "Harbor AI case study draft",
      status: "open",
      priority: "normal",
      folder: "inbox",
      unread: true,
      summary: "Elena shared edits on the customer story.",
    },
    {
      contact: 5,
      subject: "Brightpath kickoff",
      status: "snoozed",
      priority: "high",
      folder: "later",
      unread: false,
      summary: "Hana requested kickoff next Tuesday morning.",
    },
    {
      contact: 4,
      subject: "Weekly product digest",
      status: "open",
      priority: "low",
      folder: "newsletters",
      unread: false,
      summary: "Product newsletter summarizing 6 feature updates.",
    },
    {
      contact: 7,
      subject: "Invoice #4821",
      status: "closed",
      priority: "low",
      folder: "receipts",
      unread: false,
      summary: "Folio invoice for March services.",
    },
  ] as const;

  for (let i = 0; i < threadData.length; i++) {
    const t = threadData[i];
    const threadId = createId();
    await sql(
      `insert into threads (id, workspace_id, contact_id, subject, status, priority, folder, unread, ai_summary, last_message_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9, now() - make_interval(hours => $10::int))`,
      [
        threadId,
        workspaceId,
        contactIds[t.contact],
        t.subject,
        t.status,
        t.priority,
        t.folder,
        t.unread,
        t.summary,
        i * 5 + 2,
      ],
    );
    const contact = contacts[t.contact];
    await sql(
      `insert into messages (id, thread_id, workspace_id, direction, from_email, from_name, to_email, body_text, sent_at)
       values ($1,$2,$3,'inbound',$4,$5,'outreach@aether.demo',$6, now() - make_interval(hours => $7::int))`,
      [
        createId(),
        threadId,
        workspaceId,
        contact[0],
        `${contact[1]} ${contact[2]}`,
        `Hi,\n\n${t.summary}\n\nLooking forward to your thoughts.\n\n— ${contact[1]}`,
        i * 5 + 2,
      ],
    );
    if (i < 3) {
      await sql(
        `insert into messages (id, thread_id, workspace_id, direction, from_email, from_name, to_email, body_text, sent_at)
         values ($1,$2,$3,'outbound','outreach@aether.demo',$4,$5,$6, now() - make_interval(hours => $7::int))`,
        [
          createId(),
          threadId,
          workspaceId,
          viewer.name,
          contact[0],
          `Thanks ${contact[1]} — looping you in with next steps and a short brief.`,
          i * 5 + 1,
        ],
      );
    }
  }

  await sql(
    `insert into ai_personas (id, workspace_id, name, voice, sample_output, status)
     values
     ($1,$2,'Executive Concise','Confident, short paragraphs, no fluff','Appreciate the note — happy to share a 2-slide brief tailored to your pipeline goals.','ready'),
     ($3,$2,'Warm Founder','Friendly, specific, peer-to-peer','Loved what you are building at Harbor. Mind if I send a short teardown of your outbound funnel?','ready')`,
    [createId(), workspaceId, createId()],
  );

  await sql(
    `insert into ai_strategies (id, workspace_id, title, summary, proposal, status)
     values ($1,$2,'Accelerate enterprise replies','Shift to value-first openers and tighten follow-up cadence to 2/4/7 days.',$3,'pending')`,
    [
      createId(),
      workspaceId,
      JSON.stringify({
        changes: [
          "Rewrite step 1 subject lines around ROI",
          "Add social proof snippet in step 2",
          "Pause sends to bounced domains automatically",
        ],
        expectedLift: "+18% reply rate",
      }),
    ],
  );

  await sql(
    `insert into rules (id, workspace_id, name, description, trigger_when, action, enabled)
     values
     ($1,$2,'VIP auto-priority','Mark VIP replies as urgent','from domain is enterprise customer','set priority urgent',true),
     ($3,$2,'Receipt filing','File invoices automatically','subject contains Invoice','move to receipts',true),
     ($4,$2,'Newsletter digest','Collapse newsletters','list-unsubscribe present','move to newsletters',true)`,
    [createId(), workspaceId, createId(), createId()],
  );

  await sql(
    `insert into suppressions (id, workspace_id, email, reason, source)
     values ($1,$2,'optout@example.com','User unsubscribe','manual'),
            ($3,$2,'bounce@oldmail.test','Hard bounce','system')`,
    [createId(), workspaceId, createId()],
  );

  await sql(
    `insert into notifications (id, workspace_id, user_sub, title, body, kind, href, read)
     values
     ($1,$2,$3,'Strategy ready for review','AI Strategy Center proposed a new enterprise cadence.','approval','/ai/strategy',false),
     ($4,$2,$3,'Domain pending','mail.aether.demo still needs DKIM verification.','warning','/domains',false),
     ($5,$2,$3,'Campaign milestone','Q1 Enterprise Outreach crossed 90 replies.','success','/campaigns',true)`,
    [createId(), workspaceId, viewer.sub, createId(), createId()],
  );

  await sql(
    `insert into approvals (id, workspace_id, title, description, status, requester_name)
     values ($1,$2,'Approve AI strategy: enterprise cadence','Review proposed sequence changes before auto-apply.','pending','Aether AI'),
            ($3,$2,'Connect new sending domain','mail.aether.demo verification complete pending admin.','pending','Maya Chen')`,
    [createId(), workspaceId, createId()],
  );

  await sql(
    `insert into activity_log (id, workspace_id, actor_sub, actor_name, action, entity_type, entity_id, meta)
     values
     ($1,$2,$3,$4,'seeded_workspace','workspace',$2,'{}'),
     ($5,$2,$3,$4,'campaign_started','campaign',$6,'{"name":"Q1 Enterprise Outreach"}'),
     ($7,$2,'system','Aether AI','draft_generated','thread',null,'{"tone":"professional"}')`,
    [createId(), workspaceId, viewer.sub, viewer.name, createId(), campaignId, createId()],
  );

  await sql(
    `insert into monthly_reports (id, workspace_id, period, summary, metrics, experiments)
     values ($1,$2,'2026-03','Reply rate rose while bounce rate stayed under 2%. AI drafts saved ~11 hours.',
     $3,$4)`,
    [
      createId(),
      workspaceId,
      JSON.stringify({
        sent: 4120,
        opens: 1890,
        replies: 312,
        meetings: 47,
        timeSavedHours: 11.4,
      }),
      JSON.stringify([
        { name: "ROI subject lines", result: "+12% opens", status: "winner" },
        { name: "Short vs long body", result: "inconclusive", status: "running" },
      ]),
    ],
  );

  await sql(
    `insert into imports (id, workspace_id, filename, status, total_rows, success_rows, error_rows, mapping, completed_at)
     values ($1,$2,'enterprise-leads.csv','completed',240,236,4,$3, now() - interval '3 days')`,
    [
      createId(),
      workspaceId,
      JSON.stringify({ email: "Email", first_name: "First", last_name: "Last", company: "Company" }),
    ],
  );

  seeded.aetherSeeded.add(viewer.sub);
  return workspaceId;
}
