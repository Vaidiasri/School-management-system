-- Creates the Central Control Plane DB + 2 isolated mock School DBs with separate credentials
CREATE USER sms_control WITH PASSWORD 'sms_control_dev';
CREATE DATABASE sms_control OWNER sms_control;

CREATE USER sms_school_alpha WITH PASSWORD 'sms_alpha_dev';
CREATE DATABASE sms_school_alpha OWNER sms_school_alpha;

CREATE USER sms_school_beta WITH PASSWORD 'sms_beta_dev';
CREATE DATABASE sms_school_beta OWNER sms_school_beta;

REVOKE ALL ON DATABASE sms_control FROM PUBLIC;
REVOKE ALL ON DATABASE sms_school_alpha FROM PUBLIC;
REVOKE ALL ON DATABASE sms_school_beta FROM PUBLIC;

GRANT ALL PRIVILEGES ON DATABASE sms_control TO sms_control;
GRANT ALL PRIVILEGES ON DATABASE sms_school_alpha TO sms_school_alpha;
GRANT ALL PRIVILEGES ON DATABASE sms_school_beta TO sms_school_beta;
