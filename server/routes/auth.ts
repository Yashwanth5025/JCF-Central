import { RequestHandler } from 'express';
import { supabase, supabaseAdmin } from '../supabaseClient';
import { findInternByEmail } from './carcinome/interns';

export const handleRequestPasswordReset: RequestHandler = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    if (!supabase) {
      res.status(503).json({ error: 'Authentication service not configured' });
      return;
    }

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
      },
    });

    if (error) {
      console.error('Password reset request error:', error);
      res.status(400).json({ error: error.message });
      return;
    }

    res.json({
      success: true,
      message: 'Password reset request accepted. If email delivery is configured, the code should arrive shortly.',
    });
  } catch (error) {
    console.error('Password reset request failed:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const handleLogin: RequestHandler = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    if (!supabase) {
      res.status(503).json({ error: 'Authentication service not configured' });
      return;
    }

    console.log('Attempting login for:', email);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error('Supabase auth error:', error);
      res.status(401).json({ error: error.message });
      return;
    }

    if (data.user) {
      console.log('Auth successful for user:', data.user.id);

      const dbClient = supabaseAdmin || supabase;

      // Use service role or standard client when reading/writing user profiles
      let { data: profileData, error: profileError } = await dbClient
        .from('users')
        .select('id, name, email, department:dept_id(slug, label), role:role_id(slug, label)')
        .eq('id', data.user.id)
        .single();

      if (profileError) {
        console.log('Profile not found, creating default profile for user:', data.user.id);

        let deptId = null;
        let roleId = null;

        // Try to get default department (tech)
        const { data: defaultDept } = await dbClient
          .from('departments')
          .select('id')
          .eq('slug', 'tech')
          .single();

        if (defaultDept?.id) {
          deptId = defaultDept.id;
        } else {
          // Fallback: get the first available department
          const { data: firstDept } = await dbClient
            .from('departments')
            .select('id')
            .limit(1)
            .single();
          deptId = firstDept?.id;
        }

        // Try to get default role (member)
        const { data: defaultRole } = await dbClient
          .from('roles')
          .select('id')
          .eq('slug', 'member')
          .single();

        if (defaultRole?.id) {
          roleId = defaultRole.id;
        } else {
          // Fallback: get the first available role
          const { data: firstRole } = await dbClient
            .from('roles')
            .select('id')
            .limit(1)
            .single();
          roleId = firstRole?.id;
        }

        console.log('Using dept_id:', deptId, 'role_id:', roleId);

        // Create user profile using service role (bypasses RLS)
        const profilePayload: any = {
          id: data.user.id,
          name: data.user.email?.split('@')[0] || 'User',
          email: data.user.email,
          status: 'active',
          joined_at: new Date().toISOString()
        };

        if (deptId) profilePayload.dept_id = deptId;
        if (roleId) profilePayload.role_id = roleId;

        const { data: newProfile, error: insertError } = await dbClient
          .from('users')
          .insert([profilePayload])
          .select('id, name, email, department:dept_id(slug, label), role:role_id(slug, label)')
          .single();

        if (insertError) {
          console.error('Profile creation error:', insertError);
          // Don't block login if profile insertion fails (e.g. table permissions or missing relation)
          profileData = profilePayload;
        } else {
          profileData = newProfile;
        }
      }

      const rawName = profileData?.name || data.user.email?.split('@')[0] || 'User';
      const [firstName, ...lastNameParts] = String(rawName).split(' ');
      const deptSlug = (profileData?.department as any)?.slug || 'tech';
      const roleSlug = (profileData?.role as any)?.slug || 'member';

      const user: Record<string, string> = {
        id: profileData?.id || data.user.id,
        email: profileData?.email || data.user.email || email,
        firstName: firstName,
        lastName: lastNameParts.join(' ') || '',
        department: String(deptSlug).replace(/_/g, '-'),
        role: String(roleSlug).replace(/_/g, '-'),
      };

      // --- Carcinome intern detection ---
      // If a Carcinome Assignee entry has a matching gmail, override role to carcinome_intern and department to carcinome.
      try {
        if (user.email) {
          const intern = await findInternByEmail(user.email);
          if (intern) {
            user.role = 'carcinome_intern';
            user.department = 'carcinome';
            user.internName = intern.name;
          }
        }
      } catch (err) {
        console.warn('[Login Intern Check Error]:', err);
      }
      // ----------------------------------

      console.log('Login successful for:', user.email);
      res.json({
        user,
        session: data.session,
      });
      return;
    }

    res.status(400).json({ error: 'Login failed' });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error: ' + String(error) });
  }
};

export const handleLogout: RequestHandler = async (req, res) => {
  try {
    if (!supabase) {
      res.status(503).json({ error: 'Authentication service not configured' });
      return;
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
