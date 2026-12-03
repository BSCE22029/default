# Connect LearnHub LMS to Supabase

Until `config.js` is filled in, the LMS runs as a browser-only demo.

## Use a new project

Create a **new** Supabase project for the LMS. The LMS allows anyone to sign up. In a project shared with
another app (such as a CRM), those people would become signed-in users of that app's database too.

## Steps

1. **Create the project** at https://supabase.com/dashboard (New project).
2. **Create the tables:** open *SQL Editor*, paste all of `schema.sql`, click *Run*. Run it once only.
   (If you ran an earlier version of `schema.sql` before December 2026, run `upgrade-2.sql` instead.)
3. **Set the sign-up redirect:** *Authentication → URL Configuration*
   - Site URL: `https://moiz-ahmad-portfolio.vercel.app/projects/lms/index.html`
   - Add the same address under *Redirect URLs*.
4. **Add the keys:** *Project Settings → API*. Copy the **Project URL** and the **anon / publishable** key
   into `../config.js`.
   Never copy the `service_role` or `sb_secret_` key; the app refuses to start with one.
5. **Deploy** the portfolio, open the LMS and register with your own email.
6. **Make yourself admin:** back in *SQL Editor*, run (with your email):

   ```sql
   update public.lms_profiles set role = 'admin' where email = 'you@example.com';
   ```

7. Reload the LMS, open *Manage courses* and click **Load sample courses**.

## Things to know

- **Confirmation emails:** Supabase asks new users to confirm their email by default. Its built-in mail
  service sends only a few messages per hour, so set up your own SMTP under *Authentication* before
  inviting a class.
- **Forgotten passwords:** *Forgot password?* on the sign-in page emails a reset link back to the Redirect
  URL set in step 3. The link must be opened in a browser, and reset emails count against the email limit
  above.
- **Backups:** use the Supabase dashboard. The in-app backup and restore exist only in demo mode.
- **Free plan:** Supabase pauses free projects after a period of inactivity.
- **Scale:** the app loads everything a user may see after each change. That suits a few courses and a
  few hundred learners, not thousands.
- **Certificates** are drawn in the browser from server data. There is no public page to verify one.
- **No file uploads:** assignments are text only.

## Who can do what (enforced by the database)

| | Student | Instructor | Admin |
|---|---|---|---|
| See published courses | yes | yes | yes |
| See quiz answers | only after passing or using all attempts | own courses | all |
| Edit courses | no | own courses | all |
| Write quiz scores | no (graded by the server) | no | no |
| Grade assignments | no | own courses | all |
| See other learners' work and email | no | own courses | all |
| Change roles | no | no | yes (not their own) |
