create policy "No direct authenticated reads of agent task ledger" on public.aahana_agent_tasks for all to authenticated using (false) with check (false);
create policy "No direct authenticated reads of agent task events" on public.aahana_agent_task_events for all to authenticated using (false) with check (false);
create policy "No direct authenticated reads of system events" on public.aahana_system_events for all to authenticated using (false) with check (false);
